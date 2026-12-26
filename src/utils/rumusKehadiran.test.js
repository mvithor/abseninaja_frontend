// Satu definisi persen kehadiran murid (operasional.MD backend bagian 103): (Hadir + Terlambat) / murid wajib. Tiap bagian
// diuji dua bentuk jawaban: server baru (bidang tambahan) dan server lama (tampilan dan perilaku seperti sebelumnya).
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal as renderAsli, teksPohon } from './ujiKomponen.js';

import { persenSegmen, petakanKehadiran } from '../apps/admin-sekolah/dasbor/sumber/statistik.js';
import { petakanRingkasan, persenHadir, susunSel } from '../apps/admin-sekolah/dasbor/sumber/ringkasan.js';
import { stripLibur } from '../apps/admin-sekolah/dasbor/aturan/keadaan.js';
import { petakanPeta, tandaiTanpaData } from '../apps/admin-sekolah/dasbor/sumber/peta.js';
import { pesanGalatUnduh } from '../apps/admin-sekolah/dasbor/sumber/unduh.js';
import { susunPerKelas, susunTren } from '../apps/kepala-sekolah/aturanKepalaSekolah.js';
import { muridHariIni, susunBatang } from '../apps/kepala-sekolah/ringkasan/aturanRingkasan.js';
import { garisMurid, jumlahHari, susunKelas } from '../apps/kepala-sekolah/ringkasan/aturanK1.js';
import { detailHari, kelasKotak, susunKalender, susunTileLapisan } from '../apps/kepala-sekolah/aturanLaporanKalender.js';
import { susunKolomAngka, tileKehadiran } from '../apps/waka-kurikulum/lapkal/aturanLapkal.js';
import { susunKalenderGuru } from '../apps/guru-sekolah/laporan/aturanLaporanGuru.js';

let m;

before(async () => {
  m = await muatModulUji({
    rincian: 'src/apps/admin-sekolah/dasbor/blok/RincianKehadiran.jsx',
    kartuPeta: 'src/apps/admin-sekolah/dasbor/blok/KelasPerluDicek.jsx',
    kartuAbsensi: 'src/components/dashboards-admin-sekolah/StatistikAbsensiCard.jsx',
    rekap: 'src/views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx',
    laporan: 'src/apps/agenda-akademik/LaporanKehadiran.jsx',
    kartuTren: 'src/apps/kepala-sekolah/ringkasan/KartuTren.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a) };',
      '(^|/)(Alerts|PageContainer|ParentCard|RekapAbsensiGlobalTable|PemilihTanggal)$': 'export default function Tiruan() { return null; }',
      '^jspdf(-autotable)?$': 'export default function tiruan() {}; export const jsPDF = tiruan;',
    },
  });
});

const semua = (pohon, nama) => cariSemua(pohon, (_el, n) => n === nama);

// Komponen dibongkar sesudah tiap uji supaya pewaktunya tidak menahan proses uji.
let terpasang = [];
const renderDangkal = (komponen, props) => {
  const r = renderAsli(komponen, props);
  terpasang.push(r.bongkar);
  return r;
};
// Kartu dasbor membandingkan tanggal jawaban dengan "hari ini" di zona sekolah: jam uji dipaku ke tanggal data uji.
beforeEach(() => mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-25T10:00:00+07:00') }));
afterEach(() => {
  terpasang.forEach((bongkar) => bongkar());
  terpasang = [];
  mock.timers.reset();
});

// ---------------------------------------------------------------------------------------------
// Dasbor admin: rincian kehadiran (GET /dashboard/statistik-kehadiran)
// ---------------------------------------------------------------------------------------------

const DATA_KARTU = { Hadir: 270, Terlambat: 15, Sakit: 5, Izin: 4, 'Tanpa Keterangan': 6 };
const metaBaru = (ubah = {}) => ({
  tanggal: '2026-12-25', total_siswa_aktif: 400, murid_wajib: 400, hadir_termasuk_terlambat: 285, belum_tercatat: 100,
  persen_hadir: 71.3, sementara: true, ...ubah,
});

describe('rincian kehadiran dasbor admin', () => {
  it('server baru: segmen Belum tercatat, pembagi murid wajib, persen hadir dari server', () => {
    const hasil = petakanKehadiran({ data: DATA_KARTU, meta: metaBaru() });
    assert.deepEqual(hasil.segmen.map((s) => [s.kunci, s.jumlah]), [['hadir', 285], ['sakit', 5], ['izin', 4], ['alpa', 6], ['belum', 100]]);
    assert.equal(hasil.segmen.at(-1).label, 'Belum tercatat');
    assert.equal(hasil.total, 400);
    assert.equal(hasil.persenHadir, 71.3);
    assert.equal(hasil.sementara, true);
    assert.equal(persenSegmen(285, hasil.total, hasil.persenHadir), '71,3%');
    // Angka server dipakai apa adanya, bukan dihitung ulang.
    assert.equal(persenSegmen(285, 300, 71.3), '71,3%');
    assert.equal(persenSegmen(100, hasil.total), '25,0%');
  });

  it("persen_hadir null tampil '-', bukan 0%; murid wajib 0 atau null berarti tanpa data", () => {
    assert.equal(persenSegmen(0, 0, null), '-');
    for (const wajib of [0, null]) {
      const hasil = petakanKehadiran({
        data: { Hadir: 0, Terlambat: 0, Sakit: 0, Izin: 0, 'Tanpa Keterangan': 0 },
        meta: metaBaru({ murid_wajib: wajib, belum_tercatat: 0, persen_hadir: null }),
      });
      assert.equal(hasil.total, 0);
      assert.equal(hasil.persenHadir, null);
    }
  });

  it('server lama: empat segmen, pembagi jumlahnya, tanpa Sementara', () => {
    const hasil = petakanKehadiran({ data: DATA_KARTU, meta: { tanggal: '2026-12-25', total_siswa_aktif: 400 } });
    assert.deepEqual(hasil.segmen.map((s) => s.kunci), ['hadir', 'sakit', 'izin', 'alpa']);
    assert.equal(hasil.total, 300);
    assert.equal(hasil.persenHadir, undefined);
    assert.ok(!hasil.sementara);
    assert.equal(persenSegmen(285, 300, hasil.persenHadir), '95,0%');
    assert.equal(persenSegmen(0, 0), '0%');
  });
});

/** Kartu "Rincian kehadiran" dengan jawaban kehadiran tertentu; kueri lain belum menjawab. */
function kartuRincian(data, { murid = 400 } = {}) {
  globalThis.__uji = {
    state: { user: { userId: 1 } },
    useQuery: (o) => ({
      data: o.queryKey?.[1] === 'kehadiran' ? data : o.queryKey?.[0] === 'jumlahSiswa' ? murid : undefined,
      error: null,
      refetch: () => {},
    }),
  };
  const pohon = renderDangkal(m.rincian.default).render();
  const kartu = cariSemua(pohon, (el) => el.props?.idJudul === 'judul-rincian')[0];
  const isi = semua(kartu, 'IsiKueri')[0].props.children(data);
  return { kartu, isi };
}

describe('kartu Rincian kehadiran', () => {
  const teksLegenda = (isi) => {
    const pohon = renderDangkal(isi.type, isi.props).render();
    return semua(pohon, 'Tooltip').map((t) => t.props.title);
  };

  it('server baru: legenda Belum tercatat, tooltip hadir memakai persen server, tanda Sementara', () => {
    const data = petakanKehadiran({ data: DATA_KARTU, meta: metaBaru() });
    const { kartu, isi } = kartuRincian(data);
    const tooltip = teksLegenda(isi);
    assert.ok(tooltip.includes('285 murid, 71,3%'), tooltip.join(' | '));
    assert.ok(tooltip.includes('100 murid, 25,0%'), tooltip.join(' | '));
    assert.match(teksPohon(renderDangkal(isi.type, isi.props).render()), /Belum tercatat/);
    assert.equal(teksPohon(kartu.props.aksi), 'Sementara');
  });

  it('server lama dan hari final: tanpa tanda Sementara', () => {
    assert.ok(!kartuRincian(petakanKehadiran({ data: DATA_KARTU })).kartu.props.aksi);
    assert.ok(!kartuRincian(petakanKehadiran({ data: DATA_KARTU, meta: metaBaru({ sementara: false }) })).kartu.props.aksi);
  });

  it('jawaban bertanggal hari lain: tanpa tanda Sementara', () => {
    const data = petakanKehadiran({ data: DATA_KARTU, meta: metaBaru({ tanggal: '2026-12-24' }) });
    assert.equal(data.sementara, true);
    assert.ok(!kartuRincian(data).kartu.props.aksi);
  });

  it('murid wajib 0: Belum ada data kehadiran', () => {
    const data = petakanKehadiran({ data: {}, meta: metaBaru({ murid_wajib: 0, belum_tercatat: 0, persen_hadir: null }) });
    const { kartu, isi } = kartuRincian(data);
    assert.equal(isi.props.judul, 'Belum ada data kehadiran');
    assert.ok(!kartu.props.aksi);
  });
});

describe('kartu Rincian kehadiran: sekolah menunggu absensi pertama', () => {
  it('tetap pada keadaan kosong walau semua murid belum tercatat', () => {
    const data = petakanKehadiran({ data: {}, meta: metaBaru({ hadir_termasuk_terlambat: 0, belum_tercatat: 400, persen_hadir: 0 }) });
    const kosong = hari(data.tanggal, { hadir_termasuk_terlambat: 0, terlambat: 0, tanpa_keterangan: 0, belum_tercatat: 6 });
    const jawaban = {
      kehadiran: data, penyiapan: { selesai: false, langkah: new Set([1, 2, 5]) }, ringkasan: ringkasan(kosong, [kosong], null),
    };
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      useQuery: (o) => ({ data: jawaban[o.queryKey?.[1]] ?? (o.queryKey?.[0] === 'jumlahSiswa' ? 400 : undefined), error: null, refetch: () => {} }),
    };
    const kartu = cariSemua(renderDangkal(m.rincian.default).render(), (el) => el.props?.idJudul === 'judul-rincian')[0];
    assert.equal(semua(kartu, 'IsiKueri')[0].props.children(data).props.judul, 'Belum ada data kehadiran');
    assert.ok(!kartu.props.aksi);
  });
});

// ---------------------------------------------------------------------------------------------
// Dasbor admin: ringkasan dan peta per kelas pada hari tanpa pemindaian
// ---------------------------------------------------------------------------------------------

const hari = (tanggal, ubah = {}) => ({
  tanggal, hari_sekolah: true, lengkap: true, murid_terdaftar: 6, murid_wajib: 6, hadir_termasuk_terlambat: 5, terlambat: 1,
  sakit: 0, izin: 0, tanpa_keterangan: 1, belum_tercatat: 0, sesi_wajib: 2, sesi_belum_diisi: 0, ...ubah,
});
// Server bagian 103: hari sekolah tanpa pemindaian bernilai 0 semua, termasuk murid wajib.
const tanpaPindai = (tanggal) => hari(tanggal, {
  murid_wajib: 0, hadir_termasuk_terlambat: 0, terlambat: 0, tanpa_keterangan: 0,
});
const ringkasan = (hariIni, seri, pembanding) => petakanRingkasan({ data: { tanggal: hariIni.tanggal, hari_ini: hariIni, seri, pembanding } });

describe('ringkasan dasbor admin: murid wajib 0', () => {
  it('pembanding dan garis bukan "tidak ada yang absen"', () => {
    const r = ringkasan(hari('2026-12-15'), [tanpaPindai('2026-12-14'), hari('2026-12-15')], tanpaPindai('2026-12-08'));
    const [hadir, tanpa, terlambat] = susunSel(r, { selesai: true });
    for (const sel of [hadir, tanpa, terlambat]) {
      assert.match(sel.selisih.teks, /^Belum ada data/, sel.kunci);
      assert.equal(sel.seri[0].nilai, null, sel.kunci);
    }
    assert.equal(tanpa.nilai, '1');
  });

  it('hari ini tanpa murid wajib: angka kehadiran kosong, sesi tetap', () => {
    const [hadir, tanpa, terlambat, sesi] = susunSel(ringkasan(tanpaPindai('2026-12-15'), [], hari('2026-12-08')));
    assert.deepEqual([hadir.nilai, tanpa.nilai, terlambat.nilai], ['-', '-', '-']);
    assert.equal(tanpa.selisih.teks, 'Belum ada data hari ini');
    assert.equal(sesi.nilai, '0');
    assert.equal(persenHadir(ringkasan(tanpaPindai('2026-12-15'), [], null).hariIni), null);
  });

  it('strip libur tidak mengambil angka dari hari tanpa data', () => {
    const libur = hari('2026-12-15', { hari_sekolah: false, murid_wajib: null, hadir_termasuk_terlambat: null, terlambat: null, tanpa_keterangan: null });
    const [, tanpa] = stripLibur(ringkasan(libur, [hari('2026-12-11', { tanpa_keterangan: 4 }), tanpaPindai('2026-12-14')], null));
    assert.equal(tanpa.keterangan, 'Terakhir Jumat: 4 murid');
  });
});

const badanPeta = {
  data: {
    hari: [{ tanggal: '2026-12-14' }, { tanggal: '2026-12-15' }],
    kelas: [{
      kelas_id: 1, nama_kelas: 'X-1', tingkat_id: 10, tingkat: 'X', jumlah_murid: 30, total: 2,
      harian: [
        { tanggal: '2026-12-14', kbm: true, tidak_hadir: 0, sakit: 0, izin: 0, tanpa_keterangan: 0 },
        { tanggal: '2026-12-15', kbm: true, tidak_hadir: 2, sakit: 1, izin: 0, tanpa_keterangan: 1 },
      ],
    }],
  },
};

describe('peta per kelas: hari tanpa murid wajib', () => {
  it('sel hari itu menjadi belum ada data, bukan 0 murid tidak hadir', () => {
    const { kelas } = petakanPeta(badanPeta);
    const r = ringkasan(hari('2026-12-15'), [tanpaPindai('2026-12-14'), hari('2026-12-15')], null);
    const [lama, baru] = tandaiTanpaData(kelas, r)[0].harian;
    assert.deepEqual([lama.tidakHadir, lama.sakit, lama.tanpaKeterangan, lama.kbm], [null, null, null, true]);
    assert.equal(baru.tidakHadir, 2);
  });

  it('tanpa ringkasan atau tanpa hari seperti itu: daftar yang sama', () => {
    const { kelas } = petakanPeta(badanPeta);
    assert.equal(tandaiTanpaData(kelas, undefined), kelas);
    assert.equal(tandaiTanpaData(kelas, { belumTersedia: true }), kelas);
    assert.equal(tandaiTanpaData(kelas, ringkasan(hari('2026-12-15'), [hari('2026-12-14')], null)), kelas);
  });

  it('kartu "Kelas yang perlu dicek" meneruskan sel yang sudah ditandai', () => {
    const peta = petakanPeta(badanPeta);
    const r = ringkasan(hari('2026-12-15'), [tanpaPindai('2026-12-14'), hari('2026-12-15')], null);
    globalThis.__uji = {
      state: { user: { userId: 1 } },
      useQuery: (o) => ({
        data: o.queryKey?.[1] === 'peta' ? peta : o.queryKey?.[1] === 'ringkasan' ? r : undefined,
        error: null,
        refetch: () => {},
      }),
    };
    const pohon = renderDangkal(m.kartuPeta.default).render();
    const isi = semua(pohon, 'IsiKueri')[0].props.children(peta);
    const panas = semua(isi, 'PetaPanas')[0];
    assert.deepEqual(panas.props.kelas[0].harian.map((s) => s.tidakHadir), [null, 2]);
  });
});

// ---------------------------------------------------------------------------------------------
// Admin: kartu statistik di halaman Absensi (GET /absensi/statistik)
// ---------------------------------------------------------------------------------------------

async function kartuStatistik(badan) {
  globalThis.__klien = { get: async () => ({ data: badan }) };
  globalThis.__uji = { useQuery: () => ({ data: undefined, isLoading: false }) };
  const r = renderDangkal(m.kartuAbsensi.default);
  await giliranBerikut();
  await giliranBerikut();
  const pohon = r.render();
  const tipografi = (varian) => semua(pohon, 'Typography').filter((t) => t.props.variant === varian).map((t) => teksPohon(t));
  return {
    kartu: tipografi('subtitle1').map((judul, i) => [judul, tipografi('h4')[i]]),
    catatan: semua(pohon, 'Typography').filter((t) => t.props.role === 'status').map((t) => teksPohon(t)).join(' '),
  };
}

const LAMA = [
  ['Siswa Masuk', '270'], ['Siswa Tanpa Keterangan', '6'], ['Siswa Izin', '4'], ['Siswa Terlambat', '15'], ['Siswa Sakit', '5'],
];

describe('kartu statistik absensi', () => {
  it('server lama: lima kartu seperti semula', async () => {
    const { kartu, catatan } = await kartuStatistik({ data: DATA_KARTU, meta: { total_siswa: 400 } });
    assert.deepEqual(kartu, LAMA);
    assert.equal(catatan, '');
  });

  it('server baru: kartu Belum Tercatat dan tanda Sementara', async () => {
    const { kartu, catatan } = await kartuStatistik({ data: DATA_KARTU, meta: metaBaru() });
    assert.deepEqual(kartu, [...LAMA, ['Belum Tercatat', '100']]);
    assert.match(catatan, /Sementara/);
  });

  it('server baru tanpa murid wajib: Belum ada data kehadiran, bukan nol', async () => {
    const { kartu, catatan } = await kartuStatistik({
      data: { Hadir: 0, Terlambat: 0, Sakit: 0, Izin: 0, 'Tanpa Keterangan': 0 },
      meta: metaBaru({ murid_wajib: 0, belum_tercatat: 0, persen_hadir: null }),
    });
    assert.deepEqual(kartu.map(([, nilai]) => nilai), ['-', '-', '-', '-', '-', '-']);
    assert.match(catatan, /Belum ada data kehadiran/);
  });
});

// ---------------------------------------------------------------------------------------------
// Rekap per tanggal
// ---------------------------------------------------------------------------------------------

describe('rekap absensi per tanggal', () => {
  it("'' tetap kosong, '-' tetap Tanpa Keterangan, tanpa nilai tetap '-'", async () => {
    globalThis.__klien = {
      get: async (url) => ({
        data: url.endsWith('generate-absensi-tanggal')
          ? { tanggalArray: ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'], rekap: [{ nama_siswa: 'Ani', absensi: ['✔', '', '-'] }] }
          : { data: [] },
      }),
    };
    globalThis.__uji = {
      state: { user: { name: 'Admin Uji' } },
      dispatch: () => {},
      queryClient: new QueryClient(),
      useQuery: () => ({ data: [], isLoading: false, isError: false }),
    };
    const r = renderDangkal(m.rekap.default);
    cariSemua(r.render(), (el) => el.props?.handleAbsensi)[0].props.handleAbsensi(11);
    r.render();
    await giliranBerikut();
    await giliranBerikut();
    const kisi = cariSemua(r.render(), (el) => el.props?.rows && el.props?.columns)[0];
    const [baris] = kisi.props.rows;
    assert.deepEqual([0, 1, 2, 3].map((i) => baris[`tanggal_${i}`]), ['✔', '', '-', '-']);
  });
});

// ---------------------------------------------------------------------------------------------
// Unduhan laporan gerbang
// ---------------------------------------------------------------------------------------------

const galatBlob = (status, badan) => ({ response: { status, data: new Blob([JSON.stringify(badan)], { type: 'application/json' }) } });

describe('galat unduhan laporan gerbang', () => {
  it('400, 429 PDF_MASIH_DISIAPKAN, dan 503 menampilkan msg server dari blob', async () => {
    const kasus = [
      [400, { msg: 'Rentang laporan paling panjang 400 hari.' }],
      [429, { msg: 'Laporan sebelumnya masih disiapkan.', kode: 'PDF_MASIH_DISIAPKAN' }],
      [503, { msg: 'Server sedang menyiapkan laporan lain.', kode: 'PDF_SIBUK' }],
      [503, { msg: 'Laporan sedang diproses, coba lagi.', kode: 'SEDANG_DIPROSES' }],
    ];
    for (const [status, badan] of kasus) assert.equal(await pesanGalatUnduh(galatBlob(status, badan)), badan.msg);
  });

  it('429 batas laju lain: pesan lama', async () => {
    assert.equal(await pesanGalatUnduh(galatBlob(429, { msg: 'Too many requests' })), 'Terlalu sering. Tunggu beberapa saat, lalu coba lagi.');
  });
});

// ---------------------------------------------------------------------------------------------
// Kepala sekolah
// ---------------------------------------------------------------------------------------------

const muridRingkas = (ubah) => ({
  hadir: 0, hadir_termasuk_terlambat: 0, terlambat: 0, izin: 0, sakit: 0, alpa: 0, belum_absen: 0, murid_wajib: 0, belum_tercatat: 0, ...ubah,
});
const kelasNol = (ubah = {}) => ({
  kelas_id: 1, kelas: 'X-1', libur: false, murid_wajib: 0, hadir: 0, terlambat: 0, sakit: 0, izin: 0, tanpa_keterangan: 0,
  belum_tercatat: 0, persen: null, murid_berjalan: 30, ...ubah,
});

describe('kepala sekolah: murid wajib 0', () => {
  it('kartu hari ini menyatakan belum ada data', () => {
    assert.deepEqual(muridHariIni(muridRingkas({}), { sifat: 'MASUK' }), { keadaan: 'tanpa_data' });
    assert.equal(muridHariIni(muridRingkas({ murid_wajib: 10, hadir_termasuk_terlambat: 5 }), { sifat: 'MASUK' }).persen, 50);
  });

  it('tabel dan angka per kelas kosong, bukan nol', () => {
    const hasil = susunPerKelas({ meta: { sifat_hari: 'MASUK' }, data: [kelasNol(), kelasNol({ kelas_id: 2, kelas: 'X-2' })] });
    assert.equal(hasil.tanpaData, true);
    for (const b of hasil.baris) assert.deepEqual([b.hadir, b.alpa, b.sakit, b.izin, b.terlambat, b.wajib], [null, null, null, null, null, null]);
    const jumlah = jumlahHari(susunKelas(hasil.baris).semua);
    assert.deepEqual([jumlah.hadir, jumlah.wajib, jumlah.alpa, jumlah.persen], [null, null, null, null]);
  });

  it('satu kelas tanpa murid di antara kelas berisi tidak mengosongkan yang lain', () => {
    const hasil = susunPerKelas({ meta: { sifat_hari: 'MASUK' }, data: [kelasNol(), kelasNol({ kelas_id: 2, murid_wajib: 30, hadir: 27 })] });
    assert.equal(hasil.tanpaData, false);
    assert.deepEqual(hasil.baris.map((b) => b.hadir), [0, 27]);
  });

  it('tren: hari itu tanpa data, bukan batang nol absen', () => {
    const titik = { tanggal: '2026-12-14', sifat_hari: 'MASUK', hadir: 0, sakit: 0, izin: 0, tanpa_keterangan: 0, murid_wajib: 0, belum_tercatat: 0 };
    const [batang] = susunBatang(susunTren([titik])).batang;
    assert.equal(batang.tanpaData, true);
    assert.equal(batang.absen, null);
  });

  it('server lama tanpa murid_wajib: angka apa adanya', () => {
    const titik = { tanggal: '2026-12-14', sifat_hari: 'MASUK', hadir: 8, sakit: 0, izin: 0, tanpa_keterangan: 2, total: 10 };
    assert.equal(susunBatang(susunTren([titik])).batang[0].absen, 2);
    const hasil = susunPerKelas({ meta: {}, data: [{ kelas_id: 1, kelas: 'X-1', tanpa_keterangan: 0, tercatat: 0 }] });
    assert.equal(hasil.baris[0].alpa, 0);
  });
});

// ---------------------------------------------------------------------------------------------
// Laporan kalender: hari tanpa pemindaian
// ---------------------------------------------------------------------------------------------

const TOTAL = {
  jumlah_siswa: 24, hari_wajib: 101, hadir: 14, alpa: 61, persen_hadir: 13.86, terlambat: 0, izin: 0, sakit: 0, lainnya: 0, tanpa_catatan: 26,
};

describe('kalender-harian: kehadiran null', () => {
  it('kotak dan rincian tanpa 0%', () => {
    const [h] = susunKalender({
      hari: [{ tanggal: '2026-12-14', status: 'TATAP_MUKA', kehadiran: null, agenda: [] }],
    }).hari;
    assert.equal(h.kehadiran, null);
    assert.equal(kelasKotak(h, 'hadir'), 'belum');
    assert.equal(detailHari(h, { n: 1 }).hadir, null);
  });
});

describe('kehadiran-semester: hari_tanpa_pemindaian', () => {
  const kepsek = (ubah) => susunTileLapisan('hadir', { kehadiran: { hari_sekolah: 131, total: TOTAL, ...ubah } })[1].bantu;
  const waka = (ubah) => tileKehadiran({ hari_sekolah: 131, sementara: true, total: TOTAL, kelas: [], ...ubah })[2].bantu;

  it('disebut di keterangan hari bila ada', () => {
    assert.equal(kepsek({ hari_tanpa_pemindaian: 3 }), 'hari belajar sampai hari ini, 3 tanpa pemindaian');
    assert.equal(waka({ hari_tanpa_pemindaian: 3 }), 'sampai hari ini, 3 tanpa pemindaian');
  });

  it('0 atau server lama: keterangan lama', () => {
    for (const ubah of [{}, { hari_tanpa_pemindaian: 0 }]) {
      assert.equal(kepsek(ubah), 'hari belajar sampai hari ini');
      assert.equal(waka(ubah), 'sampai hari ini');
    }
  });

  it('rekap guru wali kelas dan admin', () => {
    const bantuHari = (ubah) => {
      const data = { hari_sekolah: 131, total: TOTAL, kelas: [], peringatan: [], ...ubah };
      globalThis.__uji = { state: { user: { userId: 7 } }, useQuery: () => ({ isError: false, data }) };
      const pohon = renderDangkal(m.laporan.default, { peran: 'guru', userId: 7 }).render();
      const isi = semua(pohon, 'KerangkaLaporan')[0].props.children(data);
      return semua(isi, 'AngkaRingkas')[0].props.butir.find((b) => b.label === 'Hari sekolah').bantu;
    };
    assert.equal(bantuHari({ hari_tanpa_pemindaian: 2 }), 'menurut kalender sekolah, 2 tanpa pemindaian');
    assert.equal(bantuHari({}), 'menurut kalender sekolah');
  });
});

// ---------------------------------------------------------------------------------------------
// Putaran 2: murid_wajib per sel peta, persen_hadir di dasbor dan kepala sekolah, rata-rata dari jumlah
// ---------------------------------------------------------------------------------------------

const selPeta = (tanggal, ubah) => ({ tanggal, kbm: true, tidak_hadir: 0, sakit: 0, izin: 0, tanpa_keterangan: 0, ...ubah });
const badanPetaBaru = {
  data: {
    hari: [{ tanggal: '2026-12-14' }, { tanggal: '2026-12-15' }, { tanggal: '2026-12-16' }],
    kelas: [{
      kelas_id: 1, nama_kelas: 'X-1', tingkat_id: 10, tingkat: 'X', jumlah_murid: 30, total: 2,
      harian: [
        selPeta('2026-12-14', { murid_wajib: 0 }),
        selPeta('2026-12-15', { murid_wajib: 30, tidak_hadir: 2, sakit: 1, tanpa_keterangan: 1 }),
        selPeta('2026-12-16', { kbm: false, tidak_hadir: null, sakit: null, izin: null, tanpa_keterangan: null, murid_wajib: null }),
      ],
    }],
  },
};

describe('peta per kelas: murid_wajib dari server', () => {
  it('0 = tidak dihitung, null = kelas libur, selain itu angka apa adanya', () => {
    const [nol, isi, libur] = petakanPeta(badanPetaBaru).kelas[0].harian;
    assert.deepEqual([nol.tidakHadir, nol.sakit, nol.izin, nol.tanpaKeterangan, nol.kbm], [null, null, null, null, true]);
    assert.deepEqual([isi.tidakHadir, isi.sakit, isi.tanpaKeterangan], [2, 1, 1]);
    assert.deepEqual([libur.tidakHadir, libur.kbm], [null, false]);
  });

  it('tebakan dari seri ringkasan tidak mengalahkan angka server', () => {
    const { kelas } = petakanPeta(badanPetaBaru);
    const r = ringkasan(hari('2026-12-16'), [tanpaPindai('2026-12-15')], null);
    assert.equal(tandaiTanpaData(kelas, r)[0].harian[1].tidakHadir, 2);
  });
});

describe('dasbor admin: persen_hadir dari server', () => {
  // Nilai server sengaja berbeda dari hitungan web (285/400 = 71,25) supaya asalnya terlihat.
  const baru = (tanggal, persen) => hari(tanggal, { murid_wajib: 400, hadir_termasuk_terlambat: 285, persen_hadir: persen });

  it('hari ini, seri, dan pembanding memakai nilai server', () => {
    const r = ringkasan(baru('2026-12-15', 70), [baru('2026-12-14', 60), baru('2026-12-15', 70)], baru('2026-12-08', 50));
    assert.equal(persenHadir(r.hariIni), 70);
    const [hadir] = susunSel(r, { selesai: true });
    assert.equal(hadir.nilai, '70,0');
    assert.equal(hadir.selisih.teks, 'naik 20 poin dari Selasa lalu');
    assert.deepEqual(hadir.seri.map((t) => t.nilai), [60, 70]);
  });

  it("null tampil '-'; belum satu pun tercatat tetap '-'", () => {
    assert.equal(persenHadir(ringkasan(baru('2026-12-15', null), [], null).hariIni), null);
    const belum = hari('2026-12-15', { hadir_termasuk_terlambat: 0, belum_tercatat: 6, persen_hadir: 0 });
    assert.equal(persenHadir(ringkasan(belum, [], null).hariIni), null);
  });

  it('tanpa bidang itu dihitung seperti sebelumnya', () => {
    const lama = hari('2026-12-15', { murid_wajib: 400, hadir_termasuk_terlambat: 285 });
    assert.equal(persenHadir(ringkasan(lama, [], null).hariIni), 71.25);
  });
});

describe('kepala sekolah: persen_hadir dari server', () => {
  const titik = (tanggal, hadir, wajib, ubah = {}) => ({
    tanggal, sifat_hari: 'MASUK', hadir, total: hadir, sakit: 0, izin: 0, tanpa_keterangan: wajib - hadir, murid_wajib: wajib, belum_tercatat: 0, ...ubah,
  });

  it('kartu hari ini', () => {
    const murid = (ubah) => muridRingkas({ murid_wajib: 400, hadir_termasuk_terlambat: 285, ...ubah });
    assert.equal(muridHariIni(murid({ persen_hadir: 70 }), { sifat: 'MASUK' }).persen, 70);
    assert.equal(muridHariIni(murid({ persen_hadir: null }), { sifat: 'MASUK' }).persen, null);
    assert.equal(muridHariIni(murid({}), { sifat: 'MASUK' }).persen, 71.3);
  });

  it('garis mini memakai nilai server, tanpa bidang itu dihitung', () => {
    const baru = susunTren([titik('2026-12-14', 285, 400, { persen_hadir: 70 })]).titik;
    const lama = susunTren([titik('2026-12-14', 285, 400)]).titik;
    assert.deepEqual(garisMurid(baru, '2026-12-15', 80).nilai, [70, 80]);
    assert.deepEqual(garisMurid(lama, '2026-12-15', 80).nilai, [71.3, 80]);
  });

  it('tabel tren memakai nilai server', () => {
    const tampil = (daftar) => {
      const r = renderDangkal(m.kartuTren.default, { hari: 7, onHari: () => {}, tren: susunBatang(susunTren(daftar)) });
      const kartu = () => cariSemua(r.render(), (el) => el.props?.judul === 'Tren kehadiran murid')[0];
      cariSemua(kartu().props.kanan, (el) => el.props?.['aria-label'] === 'Tabel' || el.props?.label === 'Tabel')[0].props.onClick();
      const tabel = semua(kartu(), 'Tabel')[0];
      return teksPohon(tabel.type(tabel.props));
    };
    assert.match(tampil([titik('2026-12-14', 285, 400, { persen_hadir: 70 })]), /70%/);
    assert.match(tampil([titik('2026-12-14', 285, 400, { persen_hadir: null })]), /-/);
    assert.doesNotMatch(tampil([titik('2026-12-14', 285, 400, { persen_hadir: null })]), /71,3%/);
    assert.match(tampil([titik('2026-12-14', 285, 400)]), /71,3%/);
  });

  it('rata-rata beberapa hari: jumlah hadir dibagi jumlah murid wajib, bukan rata-rata persen', () => {
    const tren = susunBatang(susunTren([
      titik('2026-12-14', 90, 100, { persen_hadir: 90 }), titik('2026-12-15', 10, 20, { persen_hadir: 50 }),
    ]));
    assert.equal(tren.rataPersen, 83.3);
  });
});

// ---------------------------------------------------------------------------------------------
// Putaran 3: temuan uji peramban
// ---------------------------------------------------------------------------------------------

const hariKalender = (tanggal, kehadiran) => ({ tanggal, status: 'TATAP_MUKA', agenda: [], kehadiran });
const badanKalender = (hadirHariIni) => ({
  hari_ini: '2026-12-25',
  hari: [
    hariKalender('2026-12-18', { hari_wajib: 156, hadir: 0, persen: 0 }),
    hariKalender('2026-12-25', { hari_wajib: 156, hadir: hadirHariIni, persen: (hadirHariIni * 100) / 156 }),
  ],
  pola_hari: [{ hari_ke: 5, nama: 'Jumat', kehadiran: { hari_wajib: 312, hadir: 288, persen: 92.4 } }],
  hari_terendah: { kehadiran: 5 },
});
const kolomWaka = (kalender) => [{
  n: 1, mulai: '2026-12-21', selesai: '2026-12-27', hari: [{ ...kalender.hari[1], wd: 4, luar: false }],
}];

describe('Laporan Kalender: kotak hari ini sebelum ada yang hadir', () => {
  it('persen hari ini kosong (bukan 0%); hari lampau dan Pola per hari tetap', () => {
    for (const susun of [susunKalender, susunKalenderGuru]) {
      const kalender = susun(badanKalender(0));
      const [lampau, ini] = kalender.hari;
      assert.equal(ini.kehadiran.persen, null);
      assert.equal(kelasKotak(ini, 'hadir'), 'belum');
      assert.equal(detailHari(ini, { n: 1 }).hadir, 'Hadir 0 dari 156 murid (-)');
      assert.equal(lampau.kehadiran.persen, 0);
      assert.equal(detailHari(lampau, { n: 1 }).hadir, 'Hadir 0 dari 156 murid (0%)');
      assert.equal(kalender.pola[0].kehadiran.persen, 92.4);
    }
  });

  it('kotak Waka: belum ada angka, bukan 0% dan bukan "belum berjalan"', () => {
    const kalender = susunKalender(badanKalender(0));
    const kotak = (lapisan) => susunKolomAngka({
      kolom: kolomWaka(kalender), lapisan, hariIni: '2026-12-25', tenggat: [],
    })[0].hari[0];
    assert.deepEqual([kotak('hadir').jenis, kotak('hadir').ket], ['belum', 'belum ada angka']);
    // Lapisan realisasi tidak ikut berubah.
    assert.equal(kotak('meng').ket, 'belum berjalan');
  });

  it('sudah ada yang hadir: persen server apa adanya', () => {
    const ini = susunKalender(badanKalender(39)).hari[1];
    assert.equal(ini.kehadiran.persen, 25);
    assert.equal(detailHari(ini, { n: 1 }).hadir, 'Hadir 39 dari 156 murid (25%)');
  });
});

describe('Rincian kehadiran: belum satu pun tercatat', () => {
  it("tooltip Hadir '-', sama dengan kartu atas", () => {
    const data = petakanKehadiran({
      data: { Hadir: 0, Terlambat: 0, Sakit: 0, Izin: 0, 'Tanpa Keterangan': 0 },
      meta: metaBaru({ murid_wajib: 156, hadir_termasuk_terlambat: 0, belum_tercatat: 156, persen_hadir: 0 }),
    });
    assert.equal(data.persenHadir, null);
    const { isi } = kartuRincian(data);
    const tooltip = semua(renderDangkal(isi.type, isi.props).render(), 'Tooltip').map((t) => t.props.title);
    assert.ok(tooltip.includes('0 murid, -'), tooltip.join(' | '));
    assert.ok(tooltip.includes('156 murid, 100,0%'), tooltip.join(' | '));
  });
});

async function susunanKartu(badan) {
  globalThis.__klien = { get: async () => ({ data: badan }) };
  globalThis.__uji = { useQuery: () => ({ data: undefined, isLoading: false }) };
  const r = renderDangkal(m.kartuAbsensi.default);
  await giliranBerikut();
  await giliranBerikut();
  const wadah = cariSemua(r.render(), (el) => el.props?.sx?.gridTemplateColumns)[0];
  return { sx: wadah?.props.sx, kolom: (wadah?.props.children ?? []).map((k) => k.props.sx?.gridColumn?.lg ?? null) };
}

describe('kartu statistik absensi: susunan', () => {
  it('layar lebar: lima per baris, baris sama tinggi, Belum Tercatat selebar baris', async () => {
    const { sx, kolom } = await susunanKartu({ data: DATA_KARTU, meta: metaBaru() });
    assert.equal(sx.gridTemplateColumns.lg, 'repeat(5, minmax(0, 1fr))');
    assert.equal(sx.gridAutoRows.lg, '1fr');
    assert.deepEqual(kolom, [null, null, null, null, null, '1 / -1']);
  });

  it('server lama: lima kartu satu baris', async () => {
    const { kolom } = await susunanKartu({ data: DATA_KARTU, meta: { total_siswa: 400 } });
    assert.deepEqual(kolom, [null, null, null, null, null]);
  });
});
