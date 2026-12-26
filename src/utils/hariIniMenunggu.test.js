// Hari ini baru masuk persen rentang sesudah jam pulang (`hari_ini_menunggu`), dan sel peta yang belum punya satu pun catatan
// (`belum_tercatat` = `murid_wajib`). Tiap bagian diuji dua bentuk jawaban: server baru dan server lama (tanpa kunci baru).
import { after, afterEach, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal as renderAsli, teksPohon } from './ujiKomponen.js';

import { delapanTeratas, petakanPeta, saringKelas, tandaiTanpaData } from '../apps/admin-sekolah/dasbor/sumber/peta.js';
import { detailHari, kelasKotak, susunKalender } from '../apps/kepala-sekolah/aturanLaporanKalender.js';
import { susunKalenderGuru } from '../apps/guru-sekolah/laporan/aturanLaporanGuru.js';
import { susunKolomAngka } from '../apps/waka-kurikulum/lapkal/aturanLapkal.js';
import { susunTren } from '../apps/kepala-sekolah/aturanKepalaSekolah.js';
import { susunBatang } from '../apps/kepala-sekolah/ringkasan/aturanRingkasan.js';
import { garisMurid, susunKelas } from '../apps/kepala-sekolah/ringkasan/aturanK1.js';

const KETERANGAN = /Hari ini dihitung sesudah jam pulang/;

let m;
const documentAsli = globalThis.document;
before(async () => {
  globalThis.document = { getElementById: () => null };
  m = await muatModulUji({
    kepsek: 'src/views/apps/kepala-sekolah/LaporanKalenderPage.jsx',
    guru: 'src/views/apps/guru-sekolah/LaporanKalenderPage.jsx',
    waka: 'src/views/apps/waka-kurikulum/LaporanKalenderPage.jsx',
    catatan: 'src/apps/kepala-sekolah/laporan/kalender/CatatanKalender.jsx',
    kartuWaka: 'src/apps/waka-kurikulum/lapkal/KartuKalender.jsx',
    laporan: 'src/apps/agenda-akademik/LaporanKehadiran.jsx',
    peta: 'src/apps/admin-sekolah/dasbor/blok/PetaPanas.jsx',
    kartuTren: 'src/apps/kepala-sekolah/ringkasan/KartuTren.jsx',
    grafik: 'src/apps/kepala-sekolah/ringkasan/GrafikBatang.jsx',
    kelasSamping: 'src/apps/kepala-sekolah/ringkasan/KelasSamping.jsx',
    kartuKelas: 'src/apps/kepala-sekolah/ringkasan/KartuKelas.jsx',
    rincian: 'src/apps/kepala-sekolah/laporan/kalender/RincianKalender.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };',
      'useSemesterTerpilih(\\.js)?$': "export const labelSemester = (s) => String(s?.id ?? ''); export const useSemesterTerpilih = () => globalThis.__semester;",
      'akses/useAksesWaka(\\.js)?$': 'export default () => globalThis.__akses;',
    },
  });
});
after(() => { globalThis.document = documentAsli; });

// Komponen dibongkar sesudah tiap uji supaya pewaktunya tidak menahan proses uji.
let terpasang = [];
const renderDangkal = (komponen, props) => {
  const r = renderAsli(komponen, props);
  terpasang.push(r.bongkar);
  return r;
};
afterEach(() => {
  terpasang.forEach((bongkar) => bongkar());
  terpasang = [];
});

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);
const satu = (pohon, nama) => semua(pohon, nama)[0];

const HARI_INI = '2026-12-16';
const hari = (tanggal, ubah = {}) => ({
  tanggal, hari_ke: 3, pekan_ke: 1, status: 'TATAP_MUKA', agenda: [], kehadiran: null, realisasi: null, sebagian_kelas_masuk: false, ...ubah,
});
/** `menunggu` undefined = server lama (kunci tidak dikirim). */
const harian = (menunggu, daftar = [hari('2026-12-15'), hari(HARI_INI)]) => ({
  semester: { id: 'S1', semester: 'ganjil', tahun_ajaran: '2026/2027', tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-19', aktif: true },
  arsip: false,
  belum_mulai: false,
  hari_ini: HARI_INI,
  kelas_wali: { kelas_id: 71, nama_kelas: 'VII A', tingkat_id: 7 },
  peringatan: [],
  hari: daftar,
  pola_hari: [],
  hari_terendah: { kehadiran: null, realisasi: null },
  agenda_mendatang: [],
  ...(menunggu === undefined ? {} : { hari_ini_menunggu: menunggu }),
});
const PEKAN = {
  semester: { id: 'S1', tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-19', aktif: true },
  hari_ini: HARI_INI,
  peringatan: [],
  pekan: [{ mulai: '2026-12-14', selesai: '2026-12-20', dari: '2026-12-14', sampai: '2026-12-19', efektif: true, nomor_pekan_efektif: 1, hari_efektif: 6, penggunaan: 'TATAP_MUKA', keterangan: [], status: 'BERJALAN' }],
  bulan: [],
  total: { pekan: 1, pekan_efektif: 1, pekan_tidak_efektif: 0, pekan_tatap_muka: 1, hari_efektif: 6, penggunaan: {} },
};
const kehadiran = (menunggu) => ({
  peringatan: [],
  sementara: true,
  sampai: HARI_INI,
  hari_sekolah: 3,
  total: { jumlah_siswa: 30, hari_wajib: 60, hadir: 57, izin: 1, sakit: 1, alpa: 1, persen_hadir: 95 },
  kelas: [],
  murid: { total_data: 0, data: [] },
  ...(menunggu === undefined ? {} : { hari_ini_menunggu: menunggu }),
});

describe('jawaban kalender-harian', () => {
  it('hari_ini_menunggu dibaca; server lama false; guru ikut membawanya', () => {
    assert.equal(susunKalender(harian(true)).hariIniMenunggu, true);
    assert.equal(susunKalender(harian(false)).hariIniMenunggu, false);
    assert.equal(susunKalender(harian(undefined)).hariIniMenunggu, false);
    assert.equal(susunKalenderGuru(harian(true)).hariIniMenunggu, true);
  });

  it('kotak hari ini tanpa kehadiran: netral, tanpa 0% dan tanpa baris hadir', () => {
    const [, ini] = susunKalender(harian(true)).hari;
    assert.equal(kelasKotak(ini, 'hadir'), 'belum');
    assert.equal(detailHari({ ...ini, luar: false }, { n: 1 }).hadir, null);
  });
});

describe('kalender Waka: keterangan kotak hari ini', () => {
  const kotak = (h) => ({ ...h, wd: 2, luar: false });
  const ket = (menunggu, ubah = {}, lapisan = 'hadir') => {
    const baris = susunKalender(harian(true, [hari(HARI_INI, ubah)])).hari[0];
    return susunKolomAngka({
      kolom: [{ n: 1, mulai: '2026-12-14', selesai: '2026-12-20', hari: [kotak(baris)] }], lapisan, hariIni: HARI_INI, menunggu,
    })[0].hari[0];
  };

  it('menunggu jam pulang: bukan "belum berjalan" atau "tanpa angka"', () => {
    assert.equal(ket(true).ket, 'dihitung sesudah jam pulang');
    assert.equal(ket(true).jenis, 'belum');
  });

  it('server lama, lapisan mengajar, dan hari libur tidak berubah', () => {
    assert.equal(ket(undefined).ket, 'belum berjalan');
    assert.equal(ket(true, {}, 'meng').ket, 'belum berjalan');
    assert.equal(ket(true, { status: 'LIBUR' }).ket, 'libur');
  });

  it('legenda menyebut kotak itu belum berjalan atau tanpa angka', () => {
    const h = ket(true);
    const props = {
      semester: { tanggal_mulai: '2026-12-14', tanggal_selesai: '2026-12-19' }, lapisan: 'hadir', onLapisan: () => {}, tile: { daftar: [] },
      harian: { kolom: [{ n: 1, mulai: '2026-12-14', selesai: '2026-12-20', hari: [h] }], pola: [] }, onBukaTenggat: () => {},
    };
    const kartu = renderDangkal(m.kartuWaka.default, props);
    const sumber = semua(kartu.render(), 'Sumber').map((s) => s.props).find((s) => s.sumber === props.harian);
    const isi = sumber.children();
    const dalam = renderDangkal(isi.type, isi.props).render();
    const legenda = satu(dalam, 'Legenda');
    assert.match(teksPohon(renderDangkal(legenda.type, legenda.props).render()), /Belum berjalan atau tanpa angka/);
  });
});

/** Halaman kepala sekolah atau guru dengan jawaban per jenis kueri (bagian kunci ke-4). */
function halaman(modul, { kalender, rekap }) {
  const jawab = { harian: kalender, pekan: PEKAN, kehadiran: rekap, semester: [], 'semester-kartu': [], tingkat: [] };
  globalThis.__uji = {
    state: { user: { userId: 7, timezone_sekolah: 'Asia/Jakarta' } },
    location: { pathname: '/p', search: '' },
    queryClient: { getQueryData: () => undefined },
    useQuery: (o) => ({
      data: o.enabled === false ? undefined : jawab[o.queryKey[3]], error: null, isError: false, isLoading: false, isFetching: false, refetch: () => {},
    }),
  };
  const r = renderDangkal(modul.default);
  return { render: () => r.render() };
}

for (const [nama, ambil, susun] of [
  ['kepala sekolah', () => m.kepsek, susunKalender],
  ['guru wali kelas', () => m.guru, susunKalenderGuru],
]) {
  describe(`halaman ${nama}`, () => {
    const buka = (menunggu, rekap = kehadiran(menunggu), daftar = undefined) => halaman(ambil(), { kalender: susun(harian(menunggu, daftar)), rekap });
    const menunggu = (p) => satu(p, 'CatatanKalender').props.menunggu;
    const lapisan = (h, id) => { satu(h.render(), 'KartuKalender').props.onLapisan(id); return h.render(); };

    it('keterangan tampil hanya saat angka kehadiran terlihat', () => {
      const h = buka(true);
      assert.ok(!menunggu(h.render()), 'lapisan hari efektif');
      assert.equal(menunggu(lapisan(h, 'hadir')), true);
      assert.ok(!menunggu(lapisan(h, 'meng')), 'lapisan mengajar');
      satu(h.render(), 'RincianKalender').props.onTab('kelas');
      assert.equal(menunggu(h.render()), true);
    });

    it('cukup salah satu jawaban yang menandai', () => {
      const h = buka(false, kehadiran(true));
      assert.equal(menunggu(lapisan(h, 'hadir')), true);
    });

    it('server lama atau sudah lewat jam pulang: tanpa keterangan', () => {
      for (const nilai of [undefined, false]) assert.ok(!menunggu(lapisan(buka(nilai), 'hadir')), String(nilai));
    });

    it('belum ada angka karena menunggu jam pulang: bukan "data belum tersedia"', () => {
      const h = buka(true);
      const p = lapisan(h, 'hadir');
      assert.equal(satu(p, 'KartuKalender').props.tanpaData, false);
      assert.equal(satu(p, 'CatatanKalender').props.menunggu, true);
    });

    it('server lama tanpa angka tetap "data belum tersedia"', () => {
      assert.equal(satu(lapisan(buka(undefined), 'hadir'), 'KartuKalender').props.tanpaData, true);
    });
  });
}

describe('halaman kepala sekolah: tab kelas saat menunggu', () => {
  it('tanpa angka harian, tab kelas tidak menyebut data belum tersedia; server lama tetap', () => {
    const tab = (nilai) => {
      const h = halaman(m.kepsek, { kalender: susunKalender(harian(nilai)), rekap: kehadiran(nilai) });
      return satu(h.render(), 'RincianKalender').props.kelas.tanpaData;
    };
    assert.equal(tab(true), false);
    assert.equal(tab(undefined), true);
  });
});

describe('CatatanKalender', () => {
  const teks = (props) => teksPohon(renderDangkal(m.catatan.default, { namaTingkat: null, berjalan: true, hariIni: HARI_INI, peringatan: [], ...props }).render());

  it('keterangan hanya bila menunggu', () => {
    assert.match(teks({ menunggu: true }), KETERANGAN);
    assert.doesNotMatch(teks({}), KETERANGAN);
    assert.doesNotMatch(teks({ menunggu: false }), KETERANGAN);
  });
});

describe('halaman Waka', () => {
  function waka(nilai) {
    globalThis.__klien = { get: async () => ({ data: { data: [] } }) };
    globalThis.__semester = {
      options: [], semesterId: 'S1', semesterTerpilih: { id: 'S1', is_aktif: true }, setSemesterId: () => {}, isLoading: false, isError: false, error: null, refetch: () => {},
    };
    globalThis.__akses = { didukung: true, memeriksa: false, galat: null, ulang: () => {} };
    const jawab = { pekan: PEKAN, tingkat: [], kehadiran: kehadiran(nilai), harian: susunKalender(harian(nilai)) };
    globalThis.__uji = {
      state: { user: { userId: 7 } },
      searchParams: [new URLSearchParams(), () => {}],
      useQuery: (o) => ({
        data: o.enabled === false ? undefined : jawab[o.queryKey.find((k) => Object.hasOwn(jawab, k))], error: null, isError: false, refetch: () => {},
      }),
      useInfiniteQuery: () => ({ data: undefined, error: null, isError: false, refetch: () => {}, hasNextPage: false }),
    };
    const r = renderDangkal(m.waka.default);
    const catatan = () => teksPohon(cariSemua(r.render(), (el) => el.props?.className === 'lk-nt')[0]);
    const kartu = () => satu(r.render(), 'KartuKalender').props;
    return { r, catatan, kartu };
  }

  it('keterangan pada lapisan kehadiran dan tab kelas; tidak pada lapisan lain', () => {
    const h = waka(true);
    assert.doesNotMatch(h.catatan(), KETERANGAN, 'lapisan hari efektif');
    h.kartu().onLapisan('hadir');
    assert.match(h.catatan(), KETERANGAN);
    assert.equal(h.kartu().harian.kolom[0].hari[2].ket, 'dihitung sesudah jam pulang');
    h.kartu().onLapisan('meng');
    assert.doesNotMatch(h.catatan(), KETERANGAN);
    satu(h.r.render(), 'KartuRincian').props.onTab('kelas');
    assert.match(h.catatan(), KETERANGAN);
  });

  it('server lama: catatan dan kotak seperti sebelumnya', () => {
    const h = waka(undefined);
    h.kartu().onLapisan('hadir');
    assert.doesNotMatch(h.catatan(), KETERANGAN);
    assert.equal(h.kartu().harian.kolom[0].hari[2].ket, 'belum berjalan');
  });
});

describe('Laporan Kehadiran (halaman per semester)', () => {
  const peringatan = (menunggu) => {
    globalThis.__uji = { state: { user: { userId: 7 } }, useQuery: () => ({ data: undefined, isError: false }) };
    const pohon = renderDangkal(m.laporan.default, { peran: 'kepala-sekolah', userId: 7 }).render();
    const data = kehadiran(menunggu);
    return semua(satu(pohon, 'KerangkaLaporan').props.children(data), 'Alert').map(teksPohon).join(' | ');
  };

  it('menunggu: menyebut hari ini dihitung sesudah jam pulang, bukan "dihitung sampai" hari ini', () => {
    assert.match(peringatan(true), KETERANGAN);
    assert.doesNotMatch(peringatan(true), /Angka dihitung sampai/);
  });

  it('server lama atau sudah dihitung: kalimat lama', () => {
    for (const nilai of [undefined, false]) {
      assert.match(peringatan(nilai), /^Semester masih berjalan\. Angka dihitung sampai .+16 Des 2026 dan masih dapat berubah\./);
      assert.doesNotMatch(peringatan(nilai), KETERANGAN);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Peta tidak hadir per kelas: `belum_tercatat` per sel
// ---------------------------------------------------------------------------------------------

const sel = (tanggal, ubah) => ({ tanggal, kbm: true, sakit: 0, izin: 0, tanpa_keterangan: 0, tidak_hadir: 0, murid_wajib: 30, ...ubah });
const kelasPeta = (id, nama, total, harianSel) => ({ kelas_id: id, nama_kelas: nama, tingkat_id: 10, tingkat: 'X', jumlah_murid: 30, total, harian: harianSel });
const badanPeta = (belum) => {
  const kosong = belum ? { belum_tercatat: 30 } : {};
  const terisi = belum ? { belum_tercatat: 0 } : {};
  return {
    data: {
      tanggal: '2026-12-16',
      hari: [{ tanggal: '2026-12-15' }, { tanggal: '2026-12-16' }],
      kelas: [
        kelasPeta(1, 'X-1', 0, [sel('2026-12-15', { kbm: false, sakit: null, izin: null, tanpa_keterangan: null, tidak_hadir: null, murid_wajib: null }), sel('2026-12-16', kosong)]),
        kelasPeta(2, 'X-2', 0, [sel('2026-12-15', terisi), sel('2026-12-16', kosong)]),
        kelasPeta(3, 'X-3', 0, [sel('2026-12-15', terisi), sel('2026-12-16', belum ? { belum_tercatat: 29 } : {})]),
      ],
    },
  };
};

describe('peta per kelas: belum satu pun tercatat', () => {
  it('sel itu tidak diketahui, bukan 0 tidak hadir; sel yang sebagian tercatat tetap angka', () => {
    const [x1, x2, x3] = petakanPeta(badanPeta(true)).kelas;
    assert.deepEqual([x1.harian[1].tidakHadir, x1.harian[1].sakit, x1.harian[1].izin, x1.harian[1].tanpaKeterangan, x1.harian[1].kbm], [null, null, null, null, true]);
    assert.deepEqual([x2.harian[0].tidakHadir, x2.harian[1].tidakHadir], [0, null]);
    assert.equal(x3.harian[1].tidakHadir, 0);
  });

  it('total: tanpa satu pun hari berangka menjadi tidak diketahui, urut paling bawah', () => {
    const { kelas } = petakanPeta(badanPeta(true));
    assert.deepEqual(kelas.map((k) => k.total), [null, 0, 0]);
    assert.deepEqual(delapanTeratas(kelas).map((k) => k.nama), ['X-3', 'X-2', 'X-1']);
    assert.deepEqual(saringKelas(kelas).map((k) => k.nama), ['X-3', 'X-2', 'X-1']);
  });

  it('tampil "-" tanpa warna', () => {
    const { hari: kolom, kelas } = petakanPeta(badanPeta(true));
    const pohon = renderDangkal(m.peta.default, { hari: kolom, kelas: [kelas[1]], hariIni: '2026-12-16', judul: 'Peta', besar: true }).render();
    const [lalu, ini] = semua(pohon, 'ButtonBase');
    assert.equal(ini.props.children, '-');
    assert.match(ini.props['aria-label'], /belum ada data/);
    assert.equal(lalu.props.children, 0);
  });

  it('server lama (tanpa belum_tercatat): angka dan total seperti sebelumnya', () => {
    const { kelas } = petakanPeta(badanPeta(false));
    assert.deepEqual(kelas.map((k) => k.total), [0, 0, 0]);
    assert.deepEqual(kelas.map((k) => k.harian[1].tidakHadir), [0, 0, 0]);
    assert.deepEqual(delapanTeratas(kelas).map((k) => k.nama), ['X-1', 'X-2', 'X-3']);
  });
});

// ---------------------------------------------------------------------------------------------
// Tren kepala sekolah: titik `sementara` (hari ini) tampil, tetapi tidak masuk ringkasan
// ---------------------------------------------------------------------------------------------

/** `sementara` undefined = server lama (kunci tidak dikirim). */
const titikTren = (tanggal, hadir, absen, sementara) => ({
  tanggal, sifat_hari: 'MASUK', hadir, total: hadir, sakit: 0, izin: 0, tanpa_keterangan: absen, murid_wajib: 100, belum_tercatat: 100 - hadir - absen,
  ...(sementara === undefined ? {} : { sementara }),
});
const LAMPAU = [titikTren('2026-12-14', 90, 10, false), titikTren('2026-12-15', 80, 20, false)];
const tren = (...hariIni) => susunBatang(susunTren([...LAMPAU, ...hariIni]));
const ringkas = (t) => [t.rataAbsen, t.rataPersen, t.terbanyak?.tanggal ?? null, t.tersedikit?.tanggal ?? null];

const kartuTren = (data) => {
  const r = renderDangkal(m.kartuTren.default, { hari: 7, onHari: () => {}, tren: data });
  const kartu = () => cariSemua(r.render(), (el) => el.props?.judul === 'Tren kehadiran murid')[0];
  return {
    teks: () => teksPohon(kartu()),
    grafik: () => semua(kartu(), 'GrafikBatang')[0],
    tabel: () => {
      cariSemua(kartu().props.kanan, (el) => el.props?.['aria-label'] === 'Tabel')[0].props.onClick();
      const tabel = semua(kartu(), 'Tabel')[0];
      return teksPohon(tabel.type(tabel.props));
    },
  };
};

describe('tren kepala sekolah: titik hari ini yang sementara', () => {
  it('rata-rata, paling banyak, dan paling sedikit hanya dari hari yang sudah selesai', () => {
    for (const hariIni of [titikTren(HARI_INI, 10, 40, true), titikTren(HARI_INI, 10, 0, true)]) {
      assert.deepEqual(ringkas(tren(hariIni)), [15, 85, '2026-12-15', '2026-12-14']);
    }
  });

  it('batang hari ini tetap ada dengan angkanya', () => {
    const hariIni = tren(titikTren(HARI_INI, 10, 40, true)).batang.at(-1);
    assert.deepEqual([hariIni.tanggal, hariIni.absen, hariIni.hadir, hariIni.tanpaData], [HARI_INI, 40, 10, false]);
  });

  it('server lama (tanpa kunci) dan sementara false: hari ini tetap dihitung', () => {
    for (const bendera of [undefined, false]) {
      const hasil = tren(titikTren(HARI_INI, 10, 40, bendera));
      assert.deepEqual(ringkas(hasil), [23, 60, HARI_INI, '2026-12-14']);
      assert.equal('sementara' in hasil.batang.at(-1), false);
    }
  });

  it('kartu: angka ringkasan tanpa hari ini, baris tabel hari ini tetap tampil', () => {
    const kartu = kartuTren(tren(titikTren(HARI_INI, 10, 40, true)));
    assert.match(kartu.teks(), /85%/);
    assert.match(kartu.teks(), /15 murid tidak hadir per hari/);
    assert.match(kartu.teks(), /Paling banyak tidak hadir: 15 Des 2026 \(20 murid\)\. Paling sedikit: 14 Des 2026 \(10 murid\)\./);
    assert.equal(kartu.grafik().props.batang.length, 3);
    assert.match(kartu.tabel(), /40/);
  });

  it('hanya hari ini yang berdata: batang tampil, keterangannya bukan "belum ada data"', () => {
    const data = susunBatang(susunTren([titikTren(HARI_INI, 10, 40, true)]));
    assert.deepEqual(ringkas(data), [null, null, null, null]);
    const kartu = kartuTren(data);
    assert.match(kartu.teks(), /Angka hari ini masih sementara, jadi belum masuk rata-rata\./);
    assert.doesNotMatch(kartu.teks(), /Belum ada data kehadiran|rata-rata hadir|Paling banyak/);
    assert.equal(kartu.grafik().props.batang[0].absen, 40);
  });

  it('tanpa angka sama sekali hari ini: keterangan lama tetap', () => {
    const kosong = { tanggal: HARI_INI, sifat_hari: 'MASUK', hadir: null, sakit: null, izin: null, alpa: null, total: null, murid_wajib: null, sementara: true };
    assert.match(kartuTren(susunBatang(susunTren([kosong]))).teks(), /Belum ada data kehadiran pada 7 hari terakhir\./);
  });

  it('garis mini dan selisih: titik sementara tidak menjadi pembanding', () => {
    // Tren dari cache kemarin sore: titik 15 Des masih bertanda sementara ketika kartu sudah memuat 16 Des.
    const basi = susunTren([titikTren('2026-12-14', 90, 10, false), titikTren('2026-12-15', 30, 5, true)]).titik;
    const garis = garisMurid(basi, HARI_INI, 80);
    assert.deepEqual([garis.nilai, garis.selisih, garis.sebelum], [[90, 80], -10, '2026-12-14']);
  });

  it('penanda: baris tabel hari ini diberi "(sementara)", angkanya tidak diubah', () => {
    const teks = kartuTren(tren(titikTren(HARI_INI, 10, 40, true))).tabel();
    assert.equal(teks.match(/sementara/g)?.length, 1);
    assert.match(teks, /Rab 16 \(sementara\)/);
    assert.match(teks, /40/);
  });

  it('penanda: di bawah grafik menyebut hari yang masih sementara', () => {
    const kartu = kartuTren(tren(titikTren(HARI_INI, 10, 40, true)));
    assert.match(kartu.teks(), /Rab 16 \(sementara\): belum masuk rata-rata\./);
  });

  it('penanda: label dan keterangan batang hari ini menyebut sementara', () => {
    const { batang } = tren(titikTren(HARI_INI, 10, 40, true));
    const r = renderDangkal(m.grafik.default, { batang });
    const kolom = () => cariSemua(r.render(), (el) => el.props?.className?.startsWith?.('kx-col') && el.props['aria-label']);
    assert.deepEqual(kolom().map((k) => / \(sementara\):/.test(k.props['aria-label'])), [false, false, true]);
    kolom()[2].props.onFocus();
    const keterangan = cariSemua(r.render(), (el) => el.props?.className === 'kx-tip')[0];
    assert.match(teksPohon(keterangan), /\(sementara\)/);
  });

  it('penanda: batang hari ini yang belum ada datanya tidak diberi label sementara', () => {
    const kosong = { tanggal: HARI_INI, sifat_hari: 'MASUK', hadir: null, sakit: null, izin: null, alpa: null, total: null, murid_wajib: null, sementara: true };
    const { batang } = susunBatang(susunTren([...LAMPAU, kosong]));
    assert.deepEqual([batang.at(-1).absen, batang.at(-1).sementara], [null, true]);
    const r = renderDangkal(m.grafik.default, { batang });
    const kolom = () => cariSemua(r.render(), (el) => el.props?.className?.startsWith?.('kx-col') && el.props['aria-label']);
    kolom()[2].props.onFocus();
    const keterangan = teksPohon(cariSemua(r.render(), (el) => el.props?.className === 'kx-tip')[0]);
    assert.match(keterangan, /Belum ada data/);
    assert.doesNotMatch(`${keterangan} ${kolom()[2].props['aria-label']}`, /sementara/);
  });

  it('penanda: tanpa bendera sementara tidak ada tambahan apa pun', () => {
    for (const bendera of [undefined, false]) {
      const data = tren(titikTren(HARI_INI, 10, 40, bendera));
      assert.doesNotMatch(kartuTren(data).teks(), /sementara/);
      assert.doesNotMatch(kartuTren(data).tabel(), /sementara/);
      const kolom = cariSemua(renderDangkal(m.grafik.default, { batang: data.batang }).render(), (el) => el.props?.['aria-label']);
      assert.equal(kolom.some((k) => /sementara/.test(k.props['aria-label'])), false);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Temuan tinjauan
// ---------------------------------------------------------------------------------------------

const TIDAK_DIHITUNG = { murid_wajib: 0, belum_tercatat: 0 };
const LIBUR_PETA = { kbm: false, sakit: null, izin: null, tanpa_keterangan: null, tidak_hadir: null, murid_wajib: null };
const petaDari = (...kelas) => petakanPeta({ data: { hari: [{ tanggal: '2026-12-15' }, { tanggal: '2026-12-16' }], kelas } });
const duaHari = (lalu, ini) => [sel('2026-12-15', lalu), sel('2026-12-16', ini)];

describe('P2-1 peta: tanpa satu pun sel berangka, total tidak diketahui', () => {
  it('kelas tanpa murid, semua hari tanpa pemindaian, atau semua libur: total "-", bukan 0', () => {
    for (const isi of [TIDAK_DIHITUNG, LIBUR_PETA]) {
      const [k] = petaDari(kelasPeta(1, 'XII Kosong', 0, duaHari(isi, isi))).kelas;
      assert.equal(k.total, null);
    }
  });

  it('urut di bawah kelas yang benar-benar 0 tidak hadir', () => {
    const { kelas } = petaDari(kelasPeta(1, 'A Kosong', 0, duaHari(TIDAK_DIHITUNG, TIDAK_DIHITUNG)), kelasPeta(2, 'B Hadir', 0, duaHari({}, {})));
    assert.deepEqual(delapanTeratas(kelas).map((k) => k.nama), ['B Hadir', 'A Kosong']);
  });

  it('satu hari berangka saja sudah cukup: total dari server tetap', () => {
    const [k] = petaDari(kelasPeta(1, 'X-1', 2, duaHari({ tidak_hadir: 2 }, TIDAK_DIHITUNG))).kelas;
    assert.equal(k.total, 2);
  });

  it('server lama (tanpa murid_wajib): total 0 untuk kelas yang libur semua tetap', () => {
    const lama = (tanggal) => ({ tanggal, kbm: false });
    const [k] = petaDari(kelasPeta(1, 'X-1', 0, [lama('2026-12-15'), lama('2026-12-16')])).kelas;
    assert.equal(k.total, 0);
  });

  it('cadangan ringkasan: total ikut "-" bila semua sel dikosongkan, tetap bila sebagian atau tidak ada', () => {
    const selLama = (tanggal, ubah) => ({ tanggal, kbm: true, sakit: 0, izin: 0, tanpa_keterangan: 0, tidak_hadir: 0, ...ubah });
    const { kelas } = petaDari(kelasPeta(1, 'X-1', 0, [selLama('2026-12-15'), selLama('2026-12-16')]));
    const hari = (...tanggal) => ({ seri: tanggal.map((t) => ({ tanggal: t, muridWajib: 0 })) });
    assert.equal(tandaiTanpaData(kelas, hari('2026-12-15', '2026-12-16'))[0].total, null);
    assert.equal(tandaiTanpaData(kelas, hari('2026-12-15'))[0].total, 0);
    const libur = petaDari(kelasPeta(2, 'X-2', 0, [{ tanggal: '2026-12-15', kbm: false }, { tanggal: '2026-12-16', kbm: false }])).kelas;
    assert.equal(tandaiTanpaData(libur, hari('2026-12-14'))[0].total, 0);
  });
});

describe('P2-2 popover peta: penyebut murid wajib sel itu', () => {
  const popover = (ubah) => {
    const { hari: kolom, kelas } = petaDari({
      ...kelasPeta(1, 'X-A', 3, duaHari({ sakit: 3, tidak_hadir: 3, ...ubah }, {})), jumlah_murid: 1,
    });
    const r = renderDangkal(m.peta.default, { hari: kolom, kelas, hariIni: '2026-12-16', judul: 'Peta' });
    semua(r.render(), 'ButtonBase')[0].props.onClick({ currentTarget: {} });
    const isi = satu(r.render(), 'IsiSel');
    return teksPohon(isi.type(isi.props));
  };

  it('server baru: "3 dari 3", bukan "3 dari 1"', () => {
    assert.match(popover({ murid_wajib: 3 }), /3 dari 3 murid tidak hadir/);
  });

  it('server lama (tanpa murid_wajib): memakai jumlah murid kelas seperti sebelumnya', () => {
    assert.match(popover({ murid_wajib: undefined }), /3 dari 1 murid tidak hadir/);
  });
});

const barisKelas = (kelas, tingkat, hadir, wajib, belum, ubah = {}) => ({
  kunci: kelas, kelas, tingkatId: tingkat, tingkat, libur: false, hadir, wajib, belum, sakit: 0, izin: 0, alpa: 0,
  persen: wajib > 0 ? (hadir * 100) / wajib : null, ...ubah,
});

describe('P2-3 rata-rata per tingkat: kelas wajib yang belum tercatat ikut pembagi', () => {
  const pagi = [barisKelas('X A', 'X', 27, 30, 3), barisKelas('X B', 'X', 0, 30, 30)];
  const belumSemua = [barisKelas('XI A', 'XI', 0, 30, 30), barisKelas('XI B', 'XI', 0, 28, 28)];

  it('27 dari 60 murid menjadi 45%; baris kelas yang belum tercatat tetap strip', () => {
    const hasil = susunKelas(pagi);
    assert.equal(hasil.tingkat[0].persen, 45);
    assert.deepEqual(hasil.semua.map((k) => k.persen), [90, null]);
    assert.equal(hasil.donat.tanpa, 1);
  });

  it('tingkat tanpa satu pun catatan: strip, bukan 0%', () => {
    const hasil = susunKelas([...pagi, ...belumSemua]);
    assert.deepEqual(hasil.tingkatTampil.map((t) => [t.nama, t.persen]), [['X', 45], ['XI', null]]);
    assert.deepEqual(hasil.tingkat.map((t) => t.nama), ['X']);
    const samping = renderDangkal(m.kelasSamping.default, { kelas: hasil }).render();
    const cincin = semua(samping, 'Cincin').map((c) => teksPohon(c.type(c.props)));
    assert.deepEqual(cincin, ['45%Kelas X', '-Kelas XI']);
    const kartu = renderDangkal(m.kartuKelas.default, { kelas: hasil });
    const isi = () => cariSemua(kartu.render(), (el) => el.props?.judul === 'Kehadiran per kelas')[0];
    cariSemua(isi().props.kanan, (el) => el.type === 'button')[1].props.onClick();
    const daftar = satu(isi(), 'SemuaKelas');
    const kepala = cariSemua(daftar.type(daftar.props), (el) => el.type === 'h3').map(teksPohon);
    assert.deepEqual(kepala, ['Kelas XRata-rata 45%', 'Kelas XIRata-rata -']);
  });

  it('libur, tanpa murid wajib, dan server lama (belum null) seperti sebelumnya', () => {
    const libur = barisKelas('X C', 'X', 0, 30, 30, { libur: true });
    const tanpaWajib = barisKelas('X D', 'X', 0, 0, 0);
    assert.equal(susunKelas([...pagi, libur, tanpaWajib]).tingkat[0].persen, 45);
    const lama = [barisKelas('X A', 'X', 27, 30, null), barisKelas('X B', 'X', 0, 30, null, { persen: null, hadir: null })];
    assert.deepEqual(susunKelas(lama).tingkat.map((t) => t.persen), [90]);
    assert.deepEqual(susunKelas([barisKelas('XII A', 'XII', null, null, null, { persen: null })]).tingkat, []);
  });
});

const nolSesudahPulang = (menunggu) => harian(menunggu, [hari('2026-12-15'), hari(HARI_INI, { kehadiran: { hari_wajib: 30, hadir: 0, persen: 0 } })]);

describe('P3-1 kalender: 0% sesudah jam pulang pada server baru tetap 0%', () => {
  it('server baru dengan hari_ini_menunggu false: persen, warna, rincian, dan kotak Waka menulis 0%', () => {
    for (const susun of [susunKalender, susunKalenderGuru]) {
      const ini = susun(nolSesudahPulang(false)).hari[1];
      assert.equal(ini.kehadiran.persen, 0);
      assert.equal(kelasKotak(ini, 'hadir'), 'b1');
      assert.equal(detailHari(ini, { n: 1 }).hadir, 'Hadir 0 dari 30 murid (0%)');
    }
    const [kolom] = susunKolomAngka({
      kolom: [{ n: 1, mulai: '2026-12-14', selesai: '2026-12-20', hari: [{ ...susunKalender(nolSesudahPulang(false)).hari[1], wd: 2, luar: false }] }],
      lapisan: 'hadir', hariIni: HARI_INI, tenggat: null, menunggu: false,
    });
    assert.equal(kolom.hari[0].ket, 'hadir 0%');
  });

  it('server lama (tanpa kunci): pengaman "-" tetap berlaku', () => {
    assert.equal(susunKalender(nolSesudahPulang(undefined)).hari[1].kehadiran.persen, null);
  });
});

const tanpaBaris = (menunggu) => ({
  ...kehadiran(menunggu), total: { jumlah_siswa: 0, hari_wajib: 0, persen_hadir: null }, kelas: [], murid: { total_data: 0, data: [] },
});
const KOSONG_HADIR = 'Belum ada hari wajib yang dapat dihitung pada semester ini.';

describe('P3-2 rincian kosong saat menunggu: ada keterangan', () => {
  for (const [nama, ambil, susun] of [
    ['kepala sekolah', () => m.kepsek, susunKalender],
    ['guru wali kelas', () => m.guru, susunKalenderGuru],
  ]) {
    it(`halaman ${nama} mengirim pesan kosong hanya saat menunggu`, () => {
      const sumber = (menunggu) => {
        const h = halaman(ambil(), { kalender: susun(harian(menunggu)), rekap: tanpaBaris(menunggu) });
        satu(h.render(), 'KartuKalender').props.onLapisan('hadir');
        // Kueri murid baru aktif di tabnya.
        satu(h.render(), 'RincianKalender').props.onTab('murid');
        return satu(h.render(), 'RincianKalender').props;
      };
      assert.deepEqual([sumber(true).kelas.pesanKosong, sumber(true).murid.pesanKosong], [KOSONG_HADIR, KOSONG_HADIR]);
      for (const nilai of [undefined, false]) assert.deepEqual([sumber(nilai).kelas.pesanKosong, sumber(nilai).murid.pesanKosong], [undefined, undefined]);
    });
  }

  const panel = (tab, nama, ubah = {}) => {
    const dasar = { baris: [], total: 0 };
    const r = renderDangkal(m.rincian.default, {
      tab, onTab: () => {}, bulan: [], pekan: [], guru: { baris: [] }, kelas: { ...dasar, ...ubah }, murid: { ...dasar, ...ubah },
      kelasId: null, onKelas: () => {}, onLihatMurid: () => {},
    });
    const el = satu(r.render(), nama);
    return renderDangkal(el.type, el.props).render();
  };

  it('tab kelas: pesan sebagai ganti tabel kosong; tanpa pesan tabelnya seperti sebelumnya', () => {
    const pohon = panel('kelas', 'PanelKelas', { pesanKosong: KOSONG_HADIR });
    assert.equal(satu(pohon, 'Kosong').props.teks, KOSONG_HADIR);
    assert.equal(semua(pohon, 'TabelKelas').length, 0);
    assert.equal(semua(panel('kelas', 'PanelKelas'), 'TabelKelas').length, 1);
  });

  it('tab murid: pesan yang sama sebagai ganti "Tidak ada murid yang cocok."', () => {
    assert.equal(satu(panel('murid', 'PanelMurid', { pesanKosong: KOSONG_HADIR }), 'Kosong').props.teks, KOSONG_HADIR);
    assert.equal(satu(panel('murid', 'PanelMurid'), 'Kosong').props.teks, 'Tidak ada murid yang cocok.');
  });
});
