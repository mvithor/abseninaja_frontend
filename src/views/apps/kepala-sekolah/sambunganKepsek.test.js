// Sambungan layar dashboard kepala sekolah: panggilan data, kunci kueri, keadaan layar, dialog tindak lanjut, dan tidak ada
// panggilan per baris. Memakai QueryClient dan QueryObserver NYATA (bukan tiruan useQuery) dengan klien HTTP tiruan; komponen
// anak tidak dijalankan, prop yang diterimanya dibaca dan dipanggil.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon,
} from '../../../utils/ujiKomponen.js';
import { hariIniDiZona } from '../../../apps/agenda-akademik/aturanAgenda.js';
import {
  JALUR, kunciKepsek, kunciPerKelas, kunciPerhatian, kunciRingkasan, kunciRiwayat, kunciTren,
} from '../../../apps/kepala-sekolah/apiKepalaSekolah.js';
import { PESAN_BLOK_GALAT, PESAN_SEMESTER_BELUM_DIATUR } from '../../../apps/kepala-sekolah/aturanKepalaSekolah.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      ringkasan: 'src/views/dashboard/KepalaSekolah.jsx',
      kehadiran: 'src/views/apps/kepala-sekolah/KehadiranMuridPage.jsx',
      perhatian: 'src/views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx',
      pmb: 'src/views/apps/kepala-sekolah/PmbPage.jsx',
      bantuan: 'src/views/apps/kepala-sekolah/BantuanPage.jsx',
      dialog: 'src/apps/kepala-sekolah/DialogTindakLanjut.jsx',
      kepala: 'src/apps/kepala-sekolah/komponen/KepalaRingkasan.jsx',
      kunci: 'src/utils/hasilTidakPasti.js',
      tenggat: 'src/apps/kepala-sekolah/tenggat.js',
      grafik: 'src/apps/kepala-sekolah/komponen/GrafikTren.jsx',
      kartu: 'src/apps/kepala-sekolah/komponen/KartuDashboard.jsx',
      isiHari: 'src/apps/kepala-sekolah/komponen/IsiKehadiranHariIni.jsx',
      muatUlang: 'src/components/berkas/muatUlangDaftar.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (...a) => globalThis.__klien.get(...a),
          post: (...a) => globalThis.__klien.post(...a),
        };`,
      },
    },
  );
});
after(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); });
beforeEach(() => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); m.tenggat.penyimpanTenggat.bersihkan(); });

const USER = 7;
const ZONA = 'Asia/Jakarta';
const HARI_INI = hariIniDiZona(ZONA);

// ---------------------------------------------------------------------------------------------
// Alat uji
// ---------------------------------------------------------------------------------------------

/** Klien HTTP tiruan: mencatat tiap panggilan; `peta` per jalur berisi jawaban, galat, atau fungsi (params) => jawaban. */
function buatKlien(peta = {}) {
  const panggilan = [];
  const klien = {
    panggilan,
    get: async (jalur, opsi) => {
      panggilan.push({ metode: 'get', jalur, params: opsi?.params, signal: opsi?.signal });
      const jawab = peta[jalur];
      const isi = await (typeof jawab === 'function' ? jawab(opsi?.params, opsi) : jawab);
      if (isi instanceof Error) throw isi;
      return isi ?? { data: { data: [], meta: {} } };
    },
    post: async (jalur, badan) => {
      panggilan.push({ metode: 'post', jalur, badan });
      const jawab = peta[`POST ${jalur}`];
      if (jawab instanceof Error) throw jawab;
      return jawab ?? { data: { data: { id: 1 }, meta: { kode_catatan: [] } } };
    },
    reset: () => { panggilan.length = 0; },
  };
  globalThis.__klien = klien;
  return klien;
}

const tunggu = async (klien) => {
  for (let i = 0; i < 400 && klien.isFetching() > 0; i += 1) await new Promise((r) => { setTimeout(r, 5); });
  await new Promise((r) => { setTimeout(r, 10); });
};

/** Render dangkal dengan QueryClient dan QueryObserver nyata. `jumlahKueri` = banyak useQuery per render. */
function pasang(komponen, props, {
  jumlahKueri = 1, search = '', userId = USER, bawaanKlien = {}, pengguna = {},
} = {}) {
  const klien = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, ...bawaanKlien } } });
  const pengamat = [];
  const opsiMutasi = [];
  const kiriman = [];
  const navigasi = [];
  let urut = 0;
  let mengirim = false;
  globalThis.__uji = {
    queryClient: klien,
    state: { user: { userId, timezone_sekolah: ZONA, ...pengguna } },
    navigate: (...argumen) => navigasi.push(argumen),
    location: { pathname: '/', search },
    useQuery: (opsiAsli) => {
      // gcTime tak terbatas hanya di uji: pencatat gc 60 detik milik layar menahan proses uji sesudah selesai.
      // retry dimatikan di uji: jeda ulang (mis. Retry-After 90 detik) memakai pencatat waktu yang tidak ikut dibatalkan klien.
      // Kebijakan ulang (`ulangiMuat`, `jedaUlang`) diuji langsung di apiKepalaSekolah.test.js.
      const opsi = { ...opsiAsli, gcTime: Infinity, retry: false };
      const n = urut % jumlahKueri;
      urut += 1;
      if (!pengamat[n]) {
        pengamat[n] = new QueryObserver(klien, opsi);
        pengamat[n].subscribe(() => {});
      } else {
        pengamat[n].setOptions(opsi);
      }
      return pengamat[n].getCurrentResult();
    },
    useMutation: (opsi) => {
      opsiMutasi.push(opsi);
      return { mutate: (isi) => kiriman.push(isi), isPending: mengirim };
    },
  };
  const r = renderDangkal(komponen, props);
  return {
    klien,
    render: (propsBaru) => r.render(propsBaru),
    opsiMutasi,
    kiriman,
    navigasi,
    setMengirim: (nilai) => { mengirim = nilai; },
    bongkar: () => { r.bongkar(); pengamat.forEach((p) => p.destroy()); klien.clear(); },
  };
}

const jawab = (data, meta = {}) => ({
  data: {
    data, meta: { sumber: 'S', diperbarui_pada: '2026-12-17T01:05:00.000Z', zona: ZONA, cara_hitung: 'C', ...meta },
  },
});
const blok = (isi = {}) => ({
  sumber: 'Sumber blok', diperbarui_pada: '2026-12-17T01:05:00.000Z', cara_hitung: 'Cara blok', zona: ZONA, ...isi,
});
const ringkasanPenuh = (ubah = {}) => jawab({
  hari: blok({
    tanggal: HARI_INI, sifat: 'MASUK_KBM', label: 'Hari masuk', sumber: 'POLA_MINGGUAN',
  }),
  semester: blok({ semester: 'ganjil', tahun_ajaran: '2026/2027' }),
  pekan_efektif: blok({ nilai: 22 }),
  murid: blok({
    hadir: 2, terlambat: 1, izin: 1, sakit: 1, alpa: 2, belum_absen: 1,
  }),
  izin_menunggu: blok({ murid: 2, pegawai: 1 }),
  bk: blok({ terbuka: 1 }),
  pmb: blok({ status: 'tidak_aktif' }),
  ...ubah,
});
const kelasBanyak = (n) => Array.from({ length: n }, (_v, i) => ({
  kelas_id: i + 1, kelas: `K-${i + 1}`, alpa: n - i, tercatat: 30, murid_berjalan: 30,
}));
const murid = (i, ubah = {}) => ({
  siswa_id: 1000 + i,
  nama: `Murid ${i}`,
  kelas_id: 1,
  kelas: 'X-A',
  jumlah: 3,
  hari_sekolah: null,
  bulan: null,
  persen_alpa: null,
  status_tindak_lanjut: 'BELUM',
  tindak_lanjut_pada: null,
  ...ubah,
});
const galat = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

const semuaKartu = (pohon) => cariSemua(pohon, (_el, n) => n === 'KartuDashboard');
const kartuJudul = (pohon, judul) => semuaKartu(pohon).find((k) => k.props.judul === judul);
const teksSemua = (pohon, nama = 'Typography') => cariSemua(pohon, (_el, n) => n === nama).map((el) => teksPohon(el));
const tombol = (pohon, teks) => cariSemua(pohon, (_el, n) => n === 'Button').find((el) => teksPohon(el) === teks);

// ---------------------------------------------------------------------------------------------
// Kontrol positif alat uji
// ---------------------------------------------------------------------------------------------

describe('kontrol positif alat uji', () => {
  it('pencatat panggilan menghitung panggilan per baris bila ada (halaman N+1 buatan terdeteksi)', async () => {
    const klien = buatKlien();
    const baris = Array.from({ length: 25 }, (_v, i) => i);
    // Halaman buruk buatan: satu panggilan per baris.
    await Promise.all(baris.map((i) => klien.get(JALUR.tindakLanjut(1000 + i))));
    assert.equal(klien.panggilan.length, 25);
  });

  it('invalidasi seluruh kunci pengguna menandai ringkasan usang (pemeriksaan "tidak ikut disegarkan" bermakna)', () => {
    const klien = new QueryClient();
    klien.setQueryData(kunciRingkasan(USER), { data: {} });
    klien.setQueryData(kunciPerhatian(USER, { jenis: 'beruntun' }), { data: [] });
    klien.invalidateQueries({ queryKey: kunciKepsek(USER), refetchType: 'none' });
    assert.equal(klien.getQueryState(kunciRingkasan(USER)).isInvalidated, true);
    klien.clear();
  });
});

// ---------------------------------------------------------------------------------------------
// Ringkasan
// ---------------------------------------------------------------------------------------------

describe('Ringkasan', () => {
  const siapkan = (peta = {}, opsi = {}) => {
    const klien = buatKlien({
      [JALUR.ringkasan]: ringkasanPenuh(),
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: jawab(kelasBanyak(60), { sifat_hari: 'MASUK_KBM' }),
      ...peta,
    });
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3, ...opsi });
    return { klien, layar };
  };

  it('tepat tiga panggilan (ringkasan, tren 7 hari, per kelas) walau ada 60 kelas: tidak ada panggilan per baris', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    const jalur = klien.panggilan.map((p) => p.jalur).sort();
    assert.deepEqual(jalur, [JALUR.perKelas, JALUR.ringkasan, JALUR.tren].sort());
    assert.deepEqual(klien.panggilan.find((p) => p.jalur === JALUR.tren).params, { hari: 7 });
    assert.equal(klien.panggilan.find((p) => p.jalur === JALUR.perKelas).params, undefined);
    layar.bongkar();
  });

  it('kunci cache memuat id pengguna di setiap kueri dan tiap kunci unik', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const kunci = layar.klien.getQueryCache().getAll().map((q) => q.queryKey);
    assert.equal(kunci.length, 3);
    kunci.forEach((k) => assert.deepEqual(k.slice(0, 2), ['kepala-sekolah', USER]));
    assert.equal(new Set(kunci.map((k) => JSON.stringify(k))).size, 3);
    assert.ok(kunci.map((k) => JSON.stringify(k)).includes(JSON.stringify(kunciTren(USER, 7))));
    layar.bongkar();
  });

  it('empat kartu KPI (paling banyak enam), tanpa tombol setuju atau tolak, tanpa butir di luar kontrak', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const pohon = layar.render();
    const judul = semuaKartu(pohon).map((k) => k.props.judul);
    assert.deepEqual(judul.slice(0, 4), ['Kehadiran murid hari ini', 'Izin menunggu', 'Pengaduan BK', 'PMB']);
    const kpi = judul.filter((j) => ['Kehadiran murid hari ini', 'Izin menunggu', 'Pengaduan BK', 'PMB'].includes(j));
    assert.ok(kpi.length <= 6);
    const teks = [...teksSemua(pohon), ...teksSemua(pohon, 'Button')].join(' | ');
    assert.match(teks, /Keputusan ada di admin sekolah/);
    assert.doesNotMatch(teks, /setuju|tolak|jam mengajar|guru belum|perangkat ajar|peringkat/i);
    layar.bongkar();
  });

  it('setiap kartu membawa sumber, waktu pembaruan, dan cara hitung dari blok', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const pohon = layar.render();
    const bk = kartuJudul(pohon, 'Pengaduan BK').props.meta;
    assert.equal(bk.sumber, 'Sumber blok');
    assert.equal(bk.cara_hitung, 'Cara blok');
    assert.equal(bk.diperbarui_pada, '2026-12-17T01:05:00.000Z');
    assert.equal(bk.zona, ZONA);
    // Kartu tren memakai meta jawabannya sendiri.
    assert.equal(kartuJudul(pohon, 'Tren kehadiran 7 hari').props.meta.sumber, 'S');
    layar.bongkar();
  });

  it('blok galat: hanya kartu itu menampilkan galat; "Coba lagi" memuat ulang HANYA ringkasan', async () => {
    const { klien, layar } = siapkan({ [JALUR.ringkasan]: ringkasanPenuh({ bk: blok({ status: 'galat' }) }) });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(kartuJudul(pohon, 'Pengaduan BK').props.galat, PESAN_BLOK_GALAT);
    assert.equal(kartuJudul(pohon, 'Izin menunggu').props.galat, '');
    assert.equal(kartuJudul(pohon, 'Kehadiran murid hari ini').props.galat, '');
    klien.reset();
    kartuJudul(pohon, 'Pengaduan BK').props.onUlang();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [JALUR.ringkasan]);
    layar.bongkar();
  });

  it('hari libur: blok murid berisi null dan layar menerima hari LIBUR (bukan nol, bukan belum absen)', async () => {
    const libur = ringkasanPenuh({
      hari: blok({ tanggal: HARI_INI, sifat: 'LIBUR', label: 'Libur nasional' }),
      murid: blok({
        hadir: null, terlambat: null, izin: null, sakit: null, alpa: null, belum_absen: null,
      }),
    });
    const { layar } = siapkan({
      [JALUR.ringkasan]: libur,
      [JALUR.perKelas]: jawab(kelasBanyak(3).map((k) => ({ ...k, alpa: null, tercatat: null })), { sifat_hari: 'LIBUR' }),
    });
    await tunggu(layar.klien);
    const pohon = layar.render();
    const isi = cariNama(pohon, 'IsiKehadiranHariIni').props;
    assert.equal(isi.hari.sifat, 'LIBUR');
    assert.equal(isi.murid.hadir, null);
    // Butir "alpa terbanyak" tidak muncul pada hari libur.
    assert.ok(!cariNama(pohon, 'DaftarPerluPerhatian').props.butir.some((b) => b.kunci === 'kelas-alpa'));
    layar.bongkar();
  });

  it('hari masuk: butir "alpa terbanyak" turun dari per-kelas tanpa panggilan tambahan', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    const butir = cariNama(layar.render(), 'DaftarPerluPerhatian').props.butir;
    assert.match(butir.find((b) => b.kunci === 'kelas-alpa').teks, /K-1, 60 murid/);
    assert.ok(butir.length <= 5);
    assert.equal(klien.panggilan.length, 3);
    layar.bongkar();
  });

  it('semester belum diatur: kepala halaman memberi ajakan, bukan galat', () => {
    globalThis.__uji = { state: { user: {} } };
    const data = {
      hari: blok({ tanggal: HARI_INI, sifat: 'MASUK_KBM', label: 'Hari masuk' }),
      semester: { status: 'belum_diatur', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' },
      pekan_efektif: { status: 'belum_diatur', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' },
    };
    const pohon = renderDangkal(m.kepala.default, { data, meta: {}, memuat: false }).render();
    assert.equal(teksPohon(cariNama(pohon, 'Alert')), PESAN_SEMESTER_BELUM_DIATUR);
    assert.equal(cariNama(pohon, 'Alert').props.severity, 'info');
  });

  it('kepala halaman: status hari dari hari.label dan hari.sifat, bukan dari kode hari.sumber', () => {
    globalThis.__uji = { state: { user: {} } };
    const data = { hari: blok({ tanggal: '2026-12-17', sifat: 'LIBUR', label: 'Libur nasional', sumber: 'POLA_MINGGUAN' }), semester: blok({ semester: 'ganjil', tahun_ajaran: '2026/2027' }), pekan_efektif: blok({ nilai: 22 }) };
    const pohon = renderDangkal(m.kepala.default, { data, meta: { diperbarui_pada: '2026-12-17T01:05:00.000Z', zona: ZONA }, memuat: false }).render();
    const chip = cariNama(pohon, 'ChipTema').props;
    assert.equal(chip.label, 'Libur nasional');
    assert.equal(chip.warna, 'error');
    const teks = teksSemua(pohon).join(' | ');
    assert.match(teks, /Semester Ganjil 2026\/2027/);
    assert.match(teks, /Pekan efektif ke-22/);
    assert.match(teks, /Diperbarui 08\.05 WIB/);
    assert.doesNotMatch(teks, /POLA_MINGGUAN/);
  });

  it('403 mengikuti halaman terlarang yang ada', async () => {
    const { layar } = siapkan({ [JALUR.ringkasan]: galat(403, { kode: 'AKSES_DITOLAK' }) });
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    layar.bongkar();
  });

  it('galat seluruh ringkasan: pesan server dan "Coba lagi" memuat ulang hanya ringkasan; blok lain tetap terisi', async () => {
    const { klien, layar } = siapkan({ [JALUR.ringkasan]: galat(400, { msg: 'Masukan tidak sah.', kode: 'MASUKAN_TIDAK_SAH' }) });
    await tunggu(layar.klien);
    const pohon = layar.render();
    const galatKartu = cariNama(pohon, 'GalatKartu');
    assert.equal(galatKartu.props.pesan, 'Masukan tidak sah.');
    // Tren dan "Perlu perhatian" tetap terisi dari kueri sendiri.
    assert.ok(cariNama(pohon, 'DaftarPerluPerhatian').props.butir.length >= 1);
    klien.reset();
    galatKartu.props.onUlang();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [JALUR.ringkasan]);
    layar.bongkar();
  });

  it('tidak ada panggilan sebelum id pengguna diketahui', async () => {
    const klien = buatKlien();
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3, userId: null });
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Kehadiran Murid
// ---------------------------------------------------------------------------------------------

describe('Kehadiran Murid', () => {
  const siapkan = (peta = {}) => {
    const klien = buatKlien({
      [JALUR.tren]: jawab([{
        tanggal: HARI_INI, sifat_hari: 'MASUK_KBM', hadir: 10, sakit: 0, izin: 0, alpa: 1, total: 11,
      }]),
      [JALUR.perKelas]: jawab(kelasBanyak(40), { sifat_hari: 'MASUK_KBM', tanggal: HARI_INI }),
      ...peta,
    });
    const layar = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 2 });
    return { klien, layar };
  };
  const ubahTanggal = (layar, tanggal) => {
    cariNama(layar.render(), 'PemilihTanggal').props.onChange(tanggal);
    return layar.render();
  };
  const tanggalLokal = (ymd) => { const [t, b, h] = ymd.split('-').map(Number); return new Date(t, b - 1, h); };

  it('awal: tren 7 hari dan per kelas hari ini, dua panggilan walau 40 kelas', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.equal(klien.panggilan.length, 2);
    assert.deepEqual(klien.panggilan.find((p) => p.jalur === JALUR.tren).params, { hari: 7 });
    assert.deepEqual(klien.panggilan.find((p) => p.jalur === JALUR.perKelas).params, { tanggal: HARI_INI });
    layar.bongkar();
  });

  it('pilihan 30 hari memanggil tren sekali lagi dengan hari=30 dan tidak menyentuh per kelas', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    cariNama(layar.render(), 'ToggleButtonGroup').props.onChange({}, 30);
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => [p.jalur, p.params]), [[JALUR.tren, { hari: 30 }]]);
    // Nilai di luar 7 dan 30 tidak mengubah apa pun.
    cariNama(layar.render(), 'ToggleButtonGroup').props.onChange({}, 90);
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    layar.bongkar();
  });

  it('tanggal sesudah hari ini tidak pernah dikirim; pemilih menampilkan galat', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    const besok = new Date(tanggalLokal(HARI_INI).getTime() + 36 * 3600 * 1000);
    const pohon = ubahTanggal(layar, besok);
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    const pemilih = cariNama(pohon, 'PemilihTanggal').props;
    assert.equal(pemilih.error, true);
    assert.match(pemilih.helperText, /sesudah hari ini/);
    layar.bongkar();
  });

  it('tanggal di luar 2000-01-01 sampai 2100-12-31 dan tanggal kosong tidak dikirim', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    ubahTanggal(layar, new Date(1999, 11, 31));
    await tunggu(layar.klien);
    ubahTanggal(layar, null);
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    layar.bongkar();
  });

  it('tanggal sah memanggil per kelas sekali dengan tanggal itu', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    ubahTanggal(layar, new Date(2026, 10, 20));
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => [p.jalur, p.params]), [[JALUR.perKelas, { tanggal: '2026-11-20' }]]);
    layar.bongkar();
  });

  it('pemilih tanggal dibatasi 2000-01-01 sampai hari ini', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const p = cariNama(layar.render(), 'PemilihTanggal').props;
    assert.equal(p.minDate.getFullYear(), 2000);
    assert.equal(p.maxDate.getDate(), Number(HARI_INI.slice(8, 10)));
    layar.bongkar();
  });

  it('hari libur pada per kelas: "Hari libur", bukan tabel nol', async () => {
    const { layar } = siapkan({
      [JALUR.perKelas]: jawab(kelasBanyak(3).map((k) => ({ ...k, alpa: null, tercatat: null })), { sifat_hari: 'LIBUR', tanggal: HARI_INI }),
    });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.ok(teksSemua(pohon).includes('Hari libur'));
    assert.equal(cariSemua(pohon, (_el, n) => n === 'TableRow').length, 0);
    layar.bongkar();
  });

  it('galat 400 dari server tampil dengan msg server; "Coba lagi" memuat ulang hanya per kelas', async () => {
    const { klien, layar } = siapkan({
      [JALUR.perKelas]: galat(400, { msg: 'Tanggal tidak boleh sesudah hari ini.', kode: 'MASUKAN_TIDAK_SAH' }),
    });
    await tunggu(layar.klien);
    const kartu = kartuJudul(layar.render(), 'Alpa per kelas');
    assert.equal(kartu.props.galat, 'Tanggal tidak boleh sesudah hari ini.');
    klien.reset();
    kartu.props.onUlang();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [JALUR.perKelas]);
    layar.bongkar();
  });

  it('tabel kelas mempertahankan urutan server dan teks bantu menyebut kelas saat dicatat', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.ok(teksSemua(pohon).some((t) => /kelas pada saat absensi dicatat/.test(t)));
    const kelas = cariSemua(pohon, (_el, n) => n === 'TableRow').slice(1, 4).map((r) => teksPohon(cariSemua(r, (_e, n) => n === 'TableCell')[0]));
    assert.deepEqual(kelas, ['K-1', 'K-2', 'K-3']);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Murid Perlu Perhatian
// ---------------------------------------------------------------------------------------------

describe('Murid Perlu Perhatian', () => {
  const duaPuluhLima = () => jawab(Array.from({ length: 25 }, (_v, i) => murid(i)), {
    jenis: 'beruntun', halaman: 1, limit: 25, ada_halaman_berikutnya: true,
  });
  const siapkan = (peta = {}, opsi = {}) => {
    const klien = buatKlien({ [JALUR.perhatian]: duaPuluhLima, ...peta });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 1, ...opsi });
    return { klien, layar };
  };

  it('satu panggilan: jenis beruntun, limit 25, halaman 1, walau 25 baris; tidak ada panggilan per murid', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.equal(klien.panggilan.length, 1);
    assert.deepEqual(klien.panggilan[0].params, { jenis: 'beruntun', limit: 25, halaman: 1 });
    assert.ok(klien.panggilan.every((p) => !p.jalur.includes('tindak-lanjut')));
    layar.bongkar();
  });

  it('parameter halaman tanpa nama: ?jenis= memilih tab awal; nilai asing menjadi beruntun', async () => {
    const { klien, layar } = siapkan({}, { search: '?jenis=tinggi' });
    await tunggu(layar.klien);
    assert.equal(klien.panggilan[0].params.jenis, 'tinggi');
    layar.bongkar();
    const { klien: k2, layar: l2 } = siapkan({}, { search: '?jenis=peringkat' });
    await tunggu(l2.klien);
    assert.equal(k2.panggilan[0].params.jenis, 'beruntun');
    l2.bongkar();
  });

  it('pindah tab: tepat satu panggilan baru dengan jenis itu dan halaman 1', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    cariNama(layar.render(), 'Tabs').props.onChange({}, 'terlambat');
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.params), [{ jenis: 'terlambat', limit: 25, halaman: 1 }]);
    layar.bongkar();
  });

  it('paginasi: Berikutnya hanya bila server memberi ada_halaman_berikutnya, satu halaman per panggilan', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    assert.equal(berikutnya.props.disabled, false);
    assert.equal(tombol(layar.render(), 'Sebelumnya').props.disabled, true);
    klien.reset();
    berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.params.halaman), [2]);
    layar.bongkar();
  });

  it('halaman tunggal tanpa halaman berikutnya: tidak ada tombol paginasi', async () => {
    const { layar } = siapkan({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    await tunggu(layar.klien);
    assert.equal(tombol(layar.render(), 'Berikutnya'), undefined);
    layar.bongkar();
  });

  it('rentang: separuh tidak dikirim; keduanya sah dikirim berpasangan; lebih dari 400 hari ditolak', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    klien.reset();
    const isi = (nama, ymd) => {
      const [t, b, h] = ymd.split('-').map(Number);
      cariSemua(layar.render(), (el, n) => n === 'PemilihTanggal' && el.props.name === nama)[0].props.onChange(new Date(t, b - 1, h));
    };
    isi('dari', '2026-12-01');
    assert.equal(tombol(layar.render(), 'Terapkan rentang').props.disabled, true);
    assert.equal(klien.panggilan.length, 0);
    isi('sampai', '2026-12-10');
    const terapkan = tombol(layar.render(), 'Terapkan rentang');
    assert.equal(terapkan.props.disabled, false);
    terapkan.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.params), [{
      jenis: 'beruntun', limit: 25, halaman: 1, dari: '2026-12-01', sampai: '2026-12-10',
    }]);
    // Rentang terlalu panjang.
    isi('dari', '2025-01-01');
    assert.equal(tombol(layar.render(), 'Terapkan rentang').props.disabled, true);
    layar.bongkar();
  });

  it('daftar kosong menampilkan teks baku', async () => {
    const { layar } = siapkan({ [JALUR.perhatian]: jawab([], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    await tunggu(layar.klien);
    assert.ok(teksSemua(layar.render()).some((t) => /Tidak ada murid pada daftar ini/.test(t)));
    layar.bongkar();
  });

  it('503 audit: msg server dan "Coba lagi nanti.", tidak diulang otomatis; "Coba lagi" memuat ulang hanya daftar', async () => {
    const { klien, layar } = siapkan({
      [JALUR.perhatian]: galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }),
    });
    await tunggu(layar.klien);
    const kartu = semuaKartu(layar.render())[0];
    assert.equal(kartu.props.galat, 'Audit akses sementara tidak tersedia. Coba lagi nanti.');
    assert.equal(klien.panggilan.length, 1);
    klien.reset();
    kartu.props.onUlang();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 1);
    layar.bongkar();
  });

  it('catatan privasi tampil dan tidak ada tombol ekspor atau peringkat', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.ok(teksSemua(pohon).includes('Isi kasus BK tidak ditampilkan di sini. Hanya hitungan.'));
    const semua = [...teksSemua(pohon, 'Button'), ...teksSemua(pohon)].join(' ');
    assert.doesNotMatch(semua, /ekspor|unduh|download|peringkat/i);
    layar.bongkar();
  });

  const pemicuPalsu = () => ({
    isConnected: true, tagName: 'BUTTON', fokus: 0, focus() { this.fokus += 1; }, closest: () => null,
  });

  it('membuka murid mengisi dialog; fokus kembali ke pemicu sesudah dialog ditutup tanpa simpan (jalur gagal)', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    let pohon = layar.render();
    const buka = cariSemua(pohon, (_el, n) => n === 'TombolBuka')[0];
    const pemicu = pemicuPalsu();
    buka.props.onBuka(buka.props.baris, pemicu);
    pohon = layar.render();
    const dialog = cariNama(pohon, 'DialogTindakLanjut').props;
    assert.equal(dialog.buka, true);
    assert.equal(dialog.murid.siswaId, 1000);
    assert.equal(dialog.userId, USER);
    dialog.onTutup();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.buka, false);
    cariNama(pohon, 'DialogTindakLanjut').props.onSelesaiTutup();
    assert.equal(pemicu.fokus, 1);
    layar.bongkar();
  });

  it('simpan berhasil menutup dialog, menampilkan konfirmasi, lalu fokus kembali ke pemicu', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    let pohon = layar.render();
    const buka = cariSemua(pohon, (_el, n) => n === 'TombolBuka')[0];
    const pemicu = pemicuPalsu();
    buka.props.onBuka(buka.props.baris, pemicu);
    pohon = layar.render();
    cariNama(pohon, 'DialogTindakLanjut').props.onBerhasil('Tindak lanjut disimpan.');
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.buka, false);
    assert.equal(teksPohon(cariNama(pohon, 'Alert')), 'Tindak lanjut disimpan.');
    cariNama(pohon, 'DialogTindakLanjut').props.onSelesaiTutup();
    assert.equal(pemicu.fokus, 1);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Dialog Tindak Lanjut
// ---------------------------------------------------------------------------------------------

describe('Dialog Tindak Lanjut', () => {
  const muridDialog = { siswaId: 4021, nama: 'Murid Uji', kelas: 'X-A' };
  const riwayatServer = (ubah = {}) => jawab(
    [{
      id: 2, status: 'DITERUSKAN_BK', catatan: 'HUBUNGI_WALI', created_at: '2026-12-16T05:00:00.000Z',
    }],
    {
      halaman: 1,
      limit: 10,
      ada_halaman_berikutnya: false,
      kode_catatan: ['HUBUNGI_WALI', 'KUNJUNGAN_RUMAH', 'PANTAU_LANJUT', 'SELESAI_TANPA_TINDAKAN'],
      ...ubah,
    },
  );
  const siapkan = (props = {}, peta = {}) => {
    const klien = buatKlien({ [JALUR.tindakLanjut(4021)]: riwayatServer(), ...peta });
    const callback = { tutup: 0, berhasil: [], selesai: 0 };
    const layar = pasang(m.dialog.default, {
      userId: USER,
      buka: true,
      murid: muridDialog,
      onTutup: () => { callback.tutup += 1; },
      onBerhasil: (pesan) => callback.berhasil.push(pesan),
      onSelesaiTutup: () => { callback.selesai += 1; },
      ...props,
    });
    return { klien, layar, callback };
  };
  const isiField = (layar, label) => cariSemua(layar.render(), (_el, n) => n === 'TextField').find((el) => el.props.label === label);
  const pilih = (layar, label, nilai) => { isiField(layar, label).props.onChange({ target: { value: nilai } }); };
  const formulir = (layar) => cariSemua(layar.render(), (el) => typeof el.props.onSubmit === 'function')[0];
  const kirimForm = (layar) => formulir(layar).props.onSubmit({ preventDefault() {} });
  const tombolSimpan = (layar) => cariSemua(layar.render(), (el, n) => n === 'Button' && el.props.type === 'submit')[0];
  const lingkunganSesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
  const opsiOption = (field) => cariSemua(field.props.children, (el) => el.type === 'option');

  it('riwayat murid itu dimuat SATU kali (halaman 1) selagi dialog dibuka; tanpa murid tidak ada panggilan', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.equal(klien.panggilan.length, 1);
    assert.equal(klien.panggilan[0].jalur, JALUR.tindakLanjut(4021));
    assert.deepEqual(klien.panggilan[0].params, { limit: 10, halaman: 1 });
    layar.bongkar();

    const tutup = siapkan({ buka: false, murid: null });
    await tunggu(tutup.layar.klien);
    assert.equal(tutup.klien.panggilan.length, 0);
    tutup.layar.bongkar();
  });

  it('catatan hanya pilihan baku dari meta.kode_catatan; tidak ada isian teks bebas', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    const pohon = layar.render();
    const catatan = isiField(layar, 'Catatan');
    assert.deepEqual(opsiOption(catatan).map((el) => el.props.value), ['', 'HUBUNGI_WALI', 'KUNJUNGAN_RUMAH', 'PANTAU_LANJUT', 'SELESAI_TANPA_TINDAKAN']);
    assert.deepEqual(opsiOption(catatan).map((el) => teksPohon(el)), ['Tanpa catatan', 'Hubungi wali', 'Kunjungan rumah', 'Pantau lanjut', 'Selesai tanpa tindakan']);
    assert.equal(cariSemua(pohon, (el) => el.props.multiline === true).length, 0);
    // Semua isian adalah pilihan (select), bukan teks.
    cariSemua(pohon, (_el, n) => n === 'TextField').forEach((el) => assert.equal(el.props.select, true));
    layar.bongkar();
  });

  it('kode catatan tak dikenal dari server tampil sebagai kodenya', async () => {
    const { layar } = siapkan({}, { [JALUR.tindakLanjut(4021)]: riwayatServer({ kode_catatan: ['KODE_BARU'] }) });
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(opsiOption(isiField(layar, 'Catatan')).map((el) => teksPohon(el)), ['Tanpa catatan', 'KODE_BARU']);
    layar.bongkar();
  });

  it('tanpa daftar kode dari server, tidak ada pilihan catatan', async () => {
    const { layar } = siapkan({}, { [JALUR.tindakLanjut(4021)]: riwayatServer({ kode_catatan: undefined }) });
    await tunggu(layar.klien);
    layar.render();
    assert.equal(isiField(layar, 'Catatan').props.disabled, true);
    layar.bongkar();
  });

  it('status dengan empat label baku', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(
      opsiOption(isiField(layar, 'Status tindak lanjut')).map((el) => teksPohon(el)),
      ['Pilih status', 'Belum ditindaklanjuti', 'Diteruskan ke wali kelas', 'Diteruskan ke BK', 'Selesai'],
    );
    layar.bongkar();
  });

  it('tombol simpan nonaktif sampai status dipilih; catatan kosong tidak dikirim', async () => {
    const { klien, layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    assert.equal(tombolSimpan(layar).props.disabled, true);
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 0);
    pilih(layar, 'Status tindak lanjut', 'DITERUSKAN_WALI_KELAS');
    assert.equal(tombolSimpan(layar).props.disabled, false);
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 1);
    assert.deepEqual(layar.kiriman[0], { badan: { status: 'DITERUSKAN_WALI_KELAS' } });
    klien.reset();
    const hasil = await layar.opsiMutasi.at(-1).mutationFn(layar.kiriman[0]);
    assert.equal(hasil.data.id, 1);
    assert.deepEqual(
      klien.panggilan.map((p) => [p.metode, p.jalur, p.badan]),
      [['post', JALUR.tindakLanjut(4021), { status: 'DITERUSKAN_WALI_KELAS' }]],
    );
    layar.bongkar();
  });

  it('dengan catatan baku: badan memuat status dan kode catatan', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'DITERUSKAN_BK');
    pilih(layar, 'Catatan', 'KUNJUNGAN_RUMAH');
    kirimForm(layar);
    assert.deepEqual(layar.kiriman[0], { badan: { status: 'DITERUSKAN_BK', catatan: 'KUNJUNGAN_RUMAH' } });
    layar.bongkar();
  });

  it('tidak terkirim dua kali: kirim kedua sebelum jawaban diabaikan dan tombol terkunci saat mengirim', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    kirimForm(layar);
    assert.equal(layar.kiriman.length, 1);
    layar.setMengirim(true);
    assert.equal(tombolSimpan(layar).props.disabled, true);
    layar.bongkar();
  });

  it('berhasil: hanya riwayat murid itu dan daftar perlu perhatian disegarkan, bukan seluruh dashboard', async () => {
    const { layar, callback } = siapkan();
    await tunggu(layar.klien);
    const { klien } = layar;
    klien.setQueryData(kunciRingkasan(USER), { data: {} });
    klien.setQueryData(kunciTren(USER, 7), { data: [] });
    klien.setQueryData(kunciPerhatian(USER, { jenis: 'beruntun' }), { data: [] });
    klien.setQueryData(kunciPerhatian(USER, { jenis: 'tinggi', halaman: 2 }), { data: [] });
    klien.setQueryData(kunciRiwayat(USER, 9999, 1), { data: [] });
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    await layar.opsiMutasi.at(-1).onSuccess({ data: { id: 5 }, meta: {} }, layar.kiriman[0], lingkunganSesi());
    const usang = (kunci) => klien.getQueryState(kunci).isInvalidated;
    assert.equal(usang(kunciRiwayat(USER, 4021, 1)), true);
    assert.equal(usang(kunciPerhatian(USER, { jenis: 'beruntun' })), true);
    assert.equal(usang(kunciPerhatian(USER, { jenis: 'tinggi', halaman: 2 })), true);
    assert.equal(usang(kunciRingkasan(USER)), false);
    assert.equal(usang(kunciTren(USER, 7)), false);
    assert.equal(usang(kunciRiwayat(USER, 9999, 1)), false);
    assert.deepEqual(callback.berhasil, ['Tindak lanjut disimpan.']);
    layar.bongkar();
  });

  it('503 DASHBOARD_SIBUK: msg server tampil, tombol terkunci sesuai Retry-After, bukan hasil belum pasti', async () => {
    const { klien, layar } = siapkan({}, { 'POST /api/v1/kepala-sekolah/murid/4021/tindak-lanjut': galat(503, { msg: 'Sistem sedang sibuk, coba lagi sebentar.', kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '3' }) });
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    const pohon = layar.render();
    assert.equal(klien.panggilan.filter((p) => p.metode === 'post').length, 1);
    assert.ok(teksSemua(pohon, 'Alert').includes('Sistem sedang sibuk, coba lagi sebentar.'));
    assert.ok(teksSemua(pohon).some((t) => /^Coba lagi dalam [23] detik\.$/.test(t)));
    assert.equal(tombolSimpan(layar).props.disabled, true);
    assert.equal(m.kunci.penyimpanKunciHasilTidakPasti.ambil('kepala-sekolah-tindak-lanjut:7:4021'), null);
    layar.bongkar();
  });

  it('503 audit, 422 catatan tidak baku, dan 409 murid tidak aktif: pesan server tampil', async () => {
    const kasus = [
      [galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }), 'Audit akses sementara tidak tersedia. Coba lagi nanti.'],
      [galat(422, { msg: 'Catatan harus salah satu kode baku.', kode: 'CATATAN_TIDAK_BAKU' }), 'Catatan harus salah satu kode baku.'],
      [galat(409, { msg: 'Murid sudah tidak aktif.', kode: 'SISWA_TIDAK_AKTIF' }), 'Murid sudah tidak aktif.'],
    ];
    for (const [err, pesan] of kasus) {
      const { layar } = siapkan();
      await tunggu(layar.klien);
      layar.render();
      pilih(layar, 'Status tindak lanjut', 'SELESAI');
      kirimForm(layar);
      layar.opsiMutasi.at(-1).onError(err, layar.kiriman[0], lingkunganSesi());
      assert.ok(teksSemua(layar.render(), 'Alert').includes(pesan), pesan);
      layar.bongkar();
    }
  });

  it('putus jaringan: hasil belum pasti, kirim ulang dikunci sampai riwayat dimuat ulang', async () => {
    const { layar } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    layar.opsiMutasi.at(-1).onError(new Error('Network Error'), layar.kiriman[0], lingkunganSesi());
    const panel = cariNama(layar.render(), 'PanelHasilTidakPasti');
    assert.ok(panel.props.entri);
    assert.match(panel.props.entri.pesan, /mungkin sudah tersimpan/);
    const sebelum = layar.kiriman.length;
    layar.opsiMutasi.at(-1).onSettled();
    kirimForm(layar);
    assert.equal(layar.kiriman.length, sebelum);
    layar.bongkar();
  });

  it('jawaban yang tiba sesudah pergantian akun diabaikan', async () => {
    const { layar, callback } = siapkan();
    await tunggu(layar.klien);
    layar.render();
    pilih(layar, 'Status tindak lanjut', 'SELESAI');
    kirimForm(layar);
    const sesiLama = lingkunganSesi();
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    await layar.opsiMutasi.at(-1).onSuccess({ data: { id: 1 }, meta: {} }, layar.kiriman[0], sesiLama);
    assert.deepEqual(callback.berhasil, []);
    layar.bongkar();
  });

  it('riwayat memakai paginasi dengan ada_halaman_berikutnya dan tidak memuat semua halaman', async () => {
    const { klien, layar } = siapkan({}, { [JALUR.tindakLanjut(4021)]: riwayatServer({ ada_halaman_berikutnya: true }) });
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    assert.equal(berikutnya.props.disabled, false);
    klien.reset();
    berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.params), [{ limit: 10, halaman: 2 }]);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// PMB dan Bantuan
// ---------------------------------------------------------------------------------------------

describe('PMB', () => {
  it('satu panggilan; tanpa periode aktif menampilkan keadaan kosong baku', async () => {
    const klien = buatKlien({ [JALUR.pmb]: jawab(null, { status: 'tidak_aktif' }) });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(klien.panggilan.length, 1);
    assert.ok(teksSemua(pohon).includes('Tidak ada periode PMB yang sedang berlaku'));
    layar.bongkar();
  });

  it('periode aktif: nama periode, pendaftar, berkas, dan per gelombang', async () => {
    buatKlien({
      [JALUR.pmb]: jawab({
        periode: { id: 'p', nama: 'PMB 2027' },
        total_pendaftar: 12,
        menunggu_verifikasi: 4,
        diterima: 3,
        berkas: { disetujui: 5, menunggu: 2, perlu_perbaikan: 1 },
        gelombang: [{ id: 'g1', nama: 'Gelombang 1', total_pendaftar: 8 }],
      }),
    });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(semuaKartu(pohon)[0].props.judul, 'PMB 2027');
    const angka = cariSemua(pohon, (_el, n) => n === 'Angka').map((el) => [el.props.label, el.props.nilai]);
    assert.deepEqual(angka, [
      ['Total pendaftar', 12], ['Menunggu verifikasi', 4], ['Diterima', 3], ['Disetujui', 5], ['Menunggu', 2], ['Perlu perbaikan', 1],
    ]);
    layar.bongkar();
  });
});

describe('Bantuan', () => {
  it('tidak memanggil server; penjelasan diambil dari cache yang sudah ada', async () => {
    const klien = buatKlien();
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    layar.klien.setQueryData(kunciRingkasan(USER), {
      data: { bk: { sumber: 'Pengaduan BK', cara_hitung: 'Jumlah pengaduan baru atau ditinjau.' } }, meta: {},
    });
    const pohon = layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    assert.equal(layar.klien.isFetching(), 0);
    const teks = teksSemua(pohon).join(' | ');
    assert.match(teks, /Jumlah pengaduan baru atau ditinjau\./);
    assert.match(teks, /Belum dimuat/);
    assert.match(teks, /Peringkat kinerja administrasi guru tersedia khusus untuk kepala sekolah di halaman Kinerja Guru\. Angka hanya dihitung dari hari yang tercatat\./);
    assert.doesNotMatch(teks, /Peringkat guru belum tersedia/);
    assert.match(teks, /Isi kasus BK/);
    layar.bongkar();
  });

  it('cache pengguna lain tidak terbaca', () => {
    buatKlien();
    const layar = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1 });
    layar.klien.setQueryData(kunciRingkasan(99), { data: { bk: { sumber: 'x', cara_hitung: 'Rahasia akun lain' } }, meta: {} });
    assert.doesNotMatch(teksSemua(layar.render()).join(' | '), /Rahasia akun lain/);
    layar.bongkar();
  });
});

// ---------------------------------------------------------------------------------------------
// Perbaikan hasil tinjauan Codex
// ---------------------------------------------------------------------------------------------

const lingkunganSesi = () => ({ sesiKunci: m.kunci.penyimpanKunciHasilTidakPasti.sesi() });
const ENDPOINT_RIWAYAT = JALUR.tindakLanjut(4021);
const ENDPOINT_POST = `POST ${ENDPOINT_RIWAYAT}`;
const muridUji = { siswaId: 4021, nama: 'Murid Uji', kelas: 'X-A' };
const riwayatHalaman = (halaman, ubah = {}) => jawab(
  [{ id: 100 - halaman, status: 'SELESAI', catatan: null, created_at: '2026-12-16T05:00:00.000Z' }],
  {
    halaman, limit: 10, ada_halaman_berikutnya: true, kode_catatan: ['HUBUNGI_WALI'], ...ubah,
  },
);
const dialogProps = (callback = {}, ubah = {}) => ({
  userId: USER, buka: true, murid: muridUji, onTutup: () => {}, onBerhasil: (p) => callback.berhasil?.push(p), onSelesaiTutup: () => {}, ...ubah,
});
const medan = (layar, label) => cariSemua(layar.render(), (_el, n) => n === 'TextField').find((el) => el.props.label === label);
const pilihMedan = (layar, label, nilai) => medan(layar, label).props.onChange({ target: { value: nilai } });
const kirimFormulir = (layar) => cariSemua(layar.render(), (el) => typeof el.props.onSubmit === 'function')[0].props.onSubmit({ preventDefault() {} });
const simpanTombol = (layar) => cariSemua(layar.render(), (el, n) => n === 'Button' && el.props.type === 'submit')[0];
const paramGet = (klien) => klien.panggilan.filter((p) => p.metode === 'get').map((p) => p.params.halaman);

describe('pemulihan sesudah hasil simpan belum pasti (temuan 2)', () => {
  /** Riwayat sedang di halaman 2, lalu POST putus jaringan. */
  async function skenario(peta = {}) {
    let putaran = 0;
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: (params) => riwayatHalaman(params.halaman, { ada_halaman_berikutnya: params.halaman < 3 }),
      [ENDPOINT_POST]: new Error('Network Error'),
      ...peta,
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    putaran += 1;
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    return { klien, layar, putaran };
  }

  it('kontrol positif: pemuat ulang kueri aktif yang lama HANYA membaca halaman 2 (alasan temuan ini)', async () => {
    const { klien, layar } = await skenario();
    klien.reset();
    await m.muatUlang.muatUlangKueriAktif(layar.klien, [['kepala-sekolah', USER, 'riwayat', 4021]]).catch(() => {});
    assert.deepEqual(paramGet(klien), [2]);
    layar.bongkar();
  });

  it('pemulihan memuat halaman 1 murid yang sama dengan limit yang sama, lalu layar berpindah ke halaman 1', async () => {
    const { klien, layar } = await skenario();
    const panel = cariNama(layar.render(), 'PanelHasilTidakPasti');
    assert.ok(panel.props.entri, 'kunci terpasang');
    klien.reset();
    await panel.props.onMuatUlang();
    const get = klien.panggilan.filter((p) => p.metode === 'get');
    assert.ok(get.some((p) => p.jalur === ENDPOINT_RIWAYAT && p.params.halaman === 1 && p.params.limit === 10));
    assert.ok(get.every((p) => p.jalur === ENDPOINT_RIWAYAT));
    // Kunci terbuka dan halaman 1 yang tampil.
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, null);
    await tunggu(layar.klien);
    layar.render();
    assert.ok(layar.klien.getQueryData(kunciRiwayat(USER, 4021, 1)));
    assert.equal(tombol(layar.render(), 'Sebelumnya').props.disabled, true);
    assert.equal(simpanTombol(layar).props.disabled, false);
    layar.bongkar();
  });

  it('bila halaman 1 gagal dimuat, kunci tetap terpasang dan Simpan tetap tertutup', async () => {
    let gagal = false;
    const { klien, layar } = await skenario({
      [ENDPOINT_RIWAYAT]: (params) => {
        if (params.halaman === 1 && gagal) return galat(500, { msg: 'Internal Server Error' });
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true });
      },
    });
    const panel = cariNama(layar.render(), 'PanelHasilTidakPasti');
    gagal = true;
    await panel.props.onMuatUlang();
    let pohon = layar.render();
    const entri = cariNama(pohon, 'PanelHasilTidakPasti').props.entri;
    assert.ok(entri, 'kunci tidak boleh terbuka');
    assert.ok(entri.galatMuatUlang);
    assert.equal(simpanTombol(layar).props.disabled, true);
    // Percobaan ulang yang berhasil membuka kunci.
    gagal = false;
    layar.klien.clear();
    klien.reset();
    await cariNama(pohon, 'PanelHasilTidakPasti').props.onMuatUlang();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, null);
    layar.bongkar();
  });

  it('Simpan tidak bisa dipakai selama kunci terpasang walau halaman sudah berpindah', async () => {
    const { layar } = await skenario();
    const sebelum = layar.kiriman.length;
    layar.opsiMutasi.at(-1).onSettled();
    kirimFormulir(layar);
    assert.equal(layar.kiriman.length, sebelum);
    layar.bongkar();
  });
});

describe('Retry-After bertahan lintas murid dan layar (temuan 3)', () => {
  it('DASHBOARD_SIBUK pada satu murid menahan murid lain dan dialog baru, dan tidak hilang saat pindah murid', async () => {
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(503, { msg: 'Sibuk.', kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '90' }),
      [JALUR.tindakLanjut(5000)]: riwayatHalaman(1),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    let pohon = layar.render();
    assert.ok(teksSemua(pohon).some((t) => /^Coba lagi dalam (89|90) detik\.$/.test(t)), 'hitung mundur 90 detik, tidak dipotong 60');
    assert.equal(simpanTombol(layar).props.disabled, true);
    // Pindah ke murid lain pada instans dialog yang sama: tenggat tidak hilang.
    layar.render(dialogProps({}, { murid: { siswaId: 5000, nama: 'Murid Lain', kelas: 'X-B' } }));
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    assert.equal(simpanTombol(layar).props.disabled, true);
    assert.ok(teksSemua(layar.render(), 'Typography').some((t) => /Coba lagi dalam/.test(t)));
    layar.bongkar();
    // Dialog baru sesudah layar berganti (instans baru) juga tertahan.
    const baru = pasang(m.dialog.default, dialogProps({}, { murid: { siswaId: 5000, nama: 'Murid Lain', kelas: 'X-B' } }));
    await tunggu(baru.klien);
    baru.render();
    pilihMedan(baru, 'Status tindak lanjut', 'SELESAI');
    assert.equal(simpanTombol(baru).props.disabled, true);
    assert.equal(baru.kiriman.length, 0);
    baru.bongkar();
    assert.equal(klien.panggilan.filter((p) => p.metode === 'post').length, 1);
  });

  it('429 pada POST menahan POST berikutnya dan pembacaan, dengan tenggat yang sama', async () => {
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(429, {}, { 'retry-after': 'Thu, 17 Dec 2099 01:00:00 GMT' }),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    // Tanggal HTTP jauh di depan dibatasi satu jam, bukan jatuh ke bawaan 2 detik.
    assert.ok(m.tenggat.penyimpanTenggat.sisaDetik('semua') > 3000);
    assert.equal(simpanTombol(layar).props.disabled, true);
    // Pembacaan lain (riwayat halaman 2) ditolak tanpa menyentuh server.
    klien.reset();
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(klien.panggilan.length, 0);
    layar.bongkar();
  });

  it('sesudah keluar atau ganti akun, tenggat lama tidak berlaku', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1) });
    m.tenggat.penyimpanTenggat.catat('tulis', 600);
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    assert.equal(simpanTombol(layar).props.disabled, true);
    m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
    assert.equal(simpanTombol(layar).props.disabled, false);
    layar.bongkar();
  });
});

describe('penolakan akses dan riwayat pada dialog (temuan 4)', () => {
  it('403 pada GET riwayat mengarah ke halaman terlarang', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: galat(403, { kode: 'AKSES_DITOLAK' }) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    layar.bongkar();
  });

  it('403 pada POST mengarah ke halaman terlarang', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1), [ENDPOINT_POST]: galat(403, { kode: 'AKSES_DITOLAK' }) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    assert.equal(layar.navigasi.length, 0);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    layar.bongkar();
  });

  it('riwayat lama dikosongkan saat penyegaran gagal karena audit atau akses ditolak', async () => {
    let putaran = 0;
    buatKlien({
      [ENDPOINT_RIWAYAT]: () => {
        putaran += 1;
        return putaran === 1 ? riwayatHalaman(1) : galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' });
      },
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    let pohon = layar.render();
    assert.equal(cariSemua(pohon, (_el, n) => n === 'ChipTema').length, 1);
    await layar.klien.refetchQueries({ queryKey: kunciRiwayat(USER, 4021, 1) });
    await tunggu(layar.klien);
    pohon = layar.render();
    // Data lama masih ada di cache TanStack, tetapi tidak dirender bersama pesan galat.
    assert.ok(layar.klien.getQueryData(kunciRiwayat(USER, 4021, 1)));
    assert.equal(cariSemua(pohon, (_el, n) => n === 'ChipTema').length, 0);
    assert.equal(cariNama(pohon, 'GalatKartu').props.pesan, 'Audit akses sementara tidak tersedia. Coba lagi nanti.');
    assert.equal(cariNama(pohon, 'KeteranganMeta'), null);
    layar.bongkar();
  });

  it('murid terpilih dibersihkan sesudah transisi tutup selesai, bukan saat tombol ditekan', async () => {
    buatKlien({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    let pohon = layar.render();
    const buka = cariSemua(pohon, (_el, n) => n === 'TombolBuka')[0];
    buka.props.onBuka(buka.props.baris, { isConnected: true, tagName: 'BUTTON', focus() {}, closest: () => null });
    pohon = layar.render();
    cariNama(pohon, 'DialogTindakLanjut').props.onTutup();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.buka, false);
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.murid.siswaId, 1001);
    cariNama(pohon, 'DialogTindakLanjut').props.onSelesaiTutup();
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'DialogTindakLanjut').props.murid, null);
    layar.bongkar();
  });
});

describe('metadata dan galat parsial (temuan 6)', () => {
  it('kartu Perlu perhatian membawa sumber, waktu, dan cara hitung dari sumber datanya', async () => {
    buatKlien({
      [JALUR.ringkasan]: ringkasanPenuh(),
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: jawab(kelasBanyak(3), { sumber: 'Absensi per kelas', cara_hitung: 'Alpa per kelas.', sifat_hari: 'MASUK_KBM' }),
    });
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    const meta = kartuJudul(layar.render(), 'Perlu perhatian').props.meta;
    assert.match(meta.sumber, /Absensi per kelas/);
    assert.match(meta.sumber, /Sumber blok/);
    assert.match(meta.cara_hitung, /Alpa per kelas\./);
    assert.ok(meta.diperbarui_pada);
    layar.bongkar();
  });

  it('kepala Ringkasan menampilkan galat tiap blok dengan "Coba lagi" yang memuat ulang HANYA ringkasan', async () => {
    const klien = buatKlien({
      [JALUR.ringkasan]: ringkasanPenuh({ hari: blok({ status: 'galat' }), semester: blok({ status: 'galat' }), pekan_efektif: blok({ status: 'galat' }) }),
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: jawab(kelasBanyak(2), { sifat_hari: 'MASUK_KBM' }),
    });
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    const kepala = cariNama(layar.render(), 'KepalaRingkasan').props;
    klien.reset();
    // Kepala dijalankan sungguhan untuk membaca alert dan tombolnya.
    globalThis.__uji.state = { user: {} };
    const pohon = renderDangkal(m.kepala.default, { ...kepala }).render();
    const alert = cariSemua(pohon, (_el, n) => n === 'Alert');
    assert.deepEqual(alert.map((a) => teksPohon(a)), [
      'Status hari: Bagian ini belum dapat dimuat.',
      'Semester dan tahun ajaran: Bagian ini belum dapat dimuat.',
      'Pekan efektif: Bagian ini belum dapat dimuat.',
    ]);
    alert.forEach((a) => assert.equal(teksPohon(a.props.action), 'Coba lagi'));
    alert[0].props.action.props.onClick();
    await tunggu(layar.klien);
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [JALUR.ringkasan]);
    layar.bongkar();
  });

  it('riwayat di dialog membawa sumber, waktu, dan cara hitung', async () => {
    buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    const meta = cariNama(layar.render(), 'KeteranganMeta').props.meta;
    assert.equal(meta.sumber, 'S');
    assert.equal(meta.cara_hitung, 'C');
    layar.bongkar();
  });
});

describe('msg server dipertahankan dan isi tidak hilang saat galat (temuan 7)', () => {
  it('galat per kelas pada Ringkasan memakai msg server, tidak teks lokal', async () => {
    buatKlien({
      [JALUR.ringkasan]: ringkasanPenuh(),
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: galat(400, { msg: 'Masukan tidak sah dari server.', kode: 'MASUKAN_TIDAK_SAH' }),
    });
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    const teks = teksSemua(layar.render(), 'Alert').join(' | ');
    assert.match(teks, /Masukan tidak sah dari server\./);
    assert.doesNotMatch(teks, /belum dapat dimuat/);
    layar.bongkar();
  });

  it('pemilih tanggal per kelas tetap tampil saat galat per kelas', async () => {
    buatKlien({
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: galat(400, { msg: 'Tanggal tidak sah menurut server.', kode: 'MASUKAN_TIDAK_SAH' }),
    });
    const layar = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 2 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    const kartu = kartuJudul(pohon, 'Alpa per kelas');
    assert.equal(kartu.props.galat, 'Tanggal tidak sah menurut server.');
    assert.ok(cariNama(pohon, 'PemilihTanggal'), 'pemilih tetap ada');
    layar.bongkar();
  });

  it('KartuDashboard: galat menyembunyikan hasil kecuali ada hasil tersimpan, yang dinyatakan sebagai hasil lama', () => {
    globalThis.__uji = {};
    const anak = () => createElement('span', { id: 'anak' }, 'isi');
    const tampil = (props) => renderDangkal(m.kartu.default, { judul: 'K', ...props, children: anak() }).render();
    const ada = (props) => cariSemua(tampil(props), (el) => el.props.id === 'anak').length;
    assert.equal(ada({ galat: '' }), 1);
    assert.equal(ada({ galat: 'Galat server.' }), 0);
    assert.equal(ada({ galat: '', memuat: true }), 0);
    // Hasil tersimpan: tetap tampil, disertai pernyataan, galat, dan Coba lagi.
    const dengan = tampil({ galat: 'Galat server.', hasilTersimpan: true, onUlang: () => {} });
    assert.equal(cariSemua(dengan, (el) => el.props.id === 'anak').length, 1);
    assert.equal(cariNama(dengan, 'GalatKartu').props.pesan, 'Galat server.');
    assert.equal(teksPohon(cariNama(dengan, 'Alert')), 'Pembaruan terakhir gagal, angka di bawah hasil tersimpan sebelumnya.');
    // Tanpa galat, pernyataan tidak tampil.
    assert.equal(cariNama(tampil({ galat: '', hasilTersimpan: true }), 'Alert'), null);
  });

  it('POST 500 dengan msg: msg server dan panduan pemulihan tampil bersama pada panel', async () => {
    buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(500, { msg: 'Terjadi gangguan sementara.', kode: 'DASHBOARD_GAGAL' }),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    layar.render();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    const pesan = cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri.pesan;
    assert.match(pesan, /^Terjadi gangguan sementara\. /);
    assert.match(pesan, /mungkin sudah tersimpan/);
    layar.bongkar();
  });
});

describe('batas halaman 1000 (temuan 8)', () => {
  it('daftar: Berikutnya aktif di halaman 999 dan nonaktif di 1000 walau server memberi tanda', async () => {
    buatKlien({ [JALUR.perhatian]: (params) => jawab([murid(1)], { jenis: 'beruntun', halaman: params.halaman, ada_halaman_berikutnya: true }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    for (let i = 0; i < 998; i += 1) berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(tombol(layar.render(), 'Berikutnya').props.disabled, false, 'halaman 999');
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.ok(teksSemua(pohon).includes('Halaman 1000'));
    assert.equal(tombol(pohon, 'Berikutnya').props.disabled, true);
    layar.bongkar();
  });

  it('riwayat: Berikutnya nonaktif di halaman 1000', async () => {
    const klien = buatKlien({ [ENDPOINT_RIWAYAT]: (params) => riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true }) });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    const berikutnya = tombol(layar.render(), 'Berikutnya');
    for (let i = 0; i < 999; i += 1) berikutnya.props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(tombol(layar.render(), 'Berikutnya').props.disabled, true);
    assert.ok(klien.panggilan.every((p) => p.params.halaman <= 1000));
    layar.bongkar();
  });
});

describe('aksesibilitas tab dan grafik (temuan 9)', () => {
  it('tab terhubung ke panel: id, aria-controls, role tabpanel, aria-labelledby', async () => {
    buatKlien({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    const tab = cariSemua(pohon, (_el, n) => n === 'Tab');
    assert.equal(tab.length, 3);
    tab.forEach((t) => {
      assert.equal(t.props.id, `tab-perhatian-${t.props.value}`);
      assert.equal(t.props['aria-controls'], `panel-perhatian-${t.props.value}`);
    });
    const panel = cariSemua(pohon, (el) => el.props.role === 'tabpanel')[0];
    assert.equal(panel.props.id, 'panel-perhatian-beruntun');
    assert.equal(panel.props['aria-labelledby'], 'tab-perhatian-beruntun');
    layar.bongkar();
  });

  const titik = (tanggal, ubah = {}) => ({
    tanggal, label: tanggal, hari: Number(tanggal.slice(8)), libur: false, tanpaData: false, hadir: 10, sakit: 1, izin: 0, alpa: 1, total: 12, ...ubah,
  });
  const polaTren = () => ({
    titik: [
      titik('2026-12-11'),
      titik('2026-12-12', { libur: true, hadir: null, sakit: null, izin: null, alpa: null, total: null }),
      titik('2026-12-14', { tanpaData: true, hadir: null, sakit: null, izin: null, alpa: null, total: null }),
    ],
    totalTerbesar: 12,
  });

  it('libur dan hari tanpa data dibedakan dengan pola dan bingkai, bukan hanya warna', () => {
    globalThis.__uji = {};
    const pohon = renderDangkal(m.grafik.default, { tren: polaTren() }).render();
    const berpola = cariSemua(pohon, (el) => typeof el.props.sx?.backgroundImage === 'string' && /repeating-linear-gradient/.test(el.props.sx.backgroundImage));
    // Satu kolom libur dan satu kotak legenda libur.
    assert.equal(berpola.length, 2);
    const putus = cariSemua(pohon, (el) => el.props.sx?.border === '1px dashed');
    assert.equal(putus.length, 2);
    assert.match(cariSemua(pohon, (el) => el.props.role === 'img')[0].props['aria-label'], /1 hari libur/);
    assert.match(cariSemua(pohon, (el) => el.props.role === 'img')[0].props['aria-label'], /1 hari masuk belum ada data kehadiran/);
  });

  it('tabel harian dapat dibuka dengan tombol yang dapat difokus, tanpa hover', () => {
    globalThis.__uji = {};
    const r = renderDangkal(m.grafik.default, { tren: polaTren() });
    let pohon = r.render();
    let tombolTabel = cariSemua(pohon, (_el, n) => n === 'Button')[0];
    assert.equal(teksPohon(tombolTabel), 'Tampilkan tabel');
    assert.equal(tombolTabel.props['aria-expanded'], false);
    assert.equal(tombolTabel.props.type, 'button');
    const idTabel = tombolTabel.props['aria-controls'];
    assert.equal(cariSemua(pohon, (el) => el.props.id === idTabel).length, 1);
    // Tertutup: tabel tetap ada untuk pembaca layar (disembunyikan secara visual).
    assert.equal(cariSemua(pohon, (el) => el.props.id === idTabel)[0].props.sx.clip, 'rect(0 0 0 0)');
    tombolTabel.props.onClick();
    pohon = r.render();
    tombolTabel = cariSemua(pohon, (_el, n) => n === 'Button')[0];
    assert.equal(teksPohon(tombolTabel), 'Sembunyikan tabel');
    assert.equal(tombolTabel.props['aria-expanded'], true);
    assert.equal(cariSemua(pohon, (el) => el.props.id === idTabel)[0].props.sx.clip, undefined);
    const sel = cariSemua(pohon, (el) => el.type === 'td').map((el) => teksPohon(el));
    assert.ok(sel.includes('Libur'));
    assert.ok(sel.includes('Belum ada data kehadiran'));
  });
});

describe('hari masuk tanpa angka bukan libur pada layar (temuan 1)', () => {
  const kosong = { hadir: null, sakit: null, izin: null, alpa: null, total: null };

  it('Kehadiran Murid, per kelas: MASUK_NON_KBM tanpa angka menampilkan roster dan catatan baku, bukan "Hari libur"', async () => {
    buatKlien({
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: jawab(kelasBanyak(3).map((k) => ({ ...k, alpa: null, tercatat: null })), { sifat_hari: 'MASUK_NON_KBM', tanggal: HARI_INI }),
    });
    const layar = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 2 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    const semua = [...teksSemua(pohon), ...teksSemua(pohon, 'Alert')];
    assert.ok(!semua.includes('Hari libur'));
    assert.ok(semua.includes('Belum ada data kehadiran untuk tanggal ini.'));
    assert.ok(cariSemua(pohon, (_el, n) => n === 'TableRow').length >= 4);
    layar.bongkar();
  });

  it('Kehadiran Murid, tren: MASUK_KBM tanpa semester aktif tidak menyimpulkan libur', async () => {
    buatKlien({
      [JALUR.tren]: jawab(Array.from({ length: 7 }, (_v, i) => ({ tanggal: `2026-12-${String(10 + i).padStart(2, '0')}`, sifat_hari: 'MASUK_KBM', ...kosong })), { status: 'belum_diatur', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' }),
      [JALUR.perKelas]: jawab([], { sifat_hari: 'MASUK_KBM', status: 'belum_diatur' }),
    });
    const layar = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 2 });
    await tunggu(layar.klien);
    const teks = [...teksSemua(layar.render()), ...teksSemua(layar.render(), 'Alert')].join(' | ');
    assert.match(teks, /Belum ada data kehadiran pada 7 hari terakhir/);
    assert.match(teks, /Semester aktif belum diatur/);
    assert.doesNotMatch(teks, /Libur selama/);
    layar.bongkar();
  });

  it('Ringkasan: hari masuk tanpa angka menampilkan teks baku tanpa kata libur', () => {
    globalThis.__uji = {};
    ['MASUK_NON_KBM', 'MASUK_KBM'].forEach((sifat) => {
      const pohon = renderDangkal(m.isiHari.default, {
        murid: { hadir: null, terlambat: null, izin: null, sakit: null, alpa: null, belum_absen: null },
        hari: { sifat, label: 'Hari masuk' },
      }).render();
      const teks = teksSemua(pohon).join(' | ');
      assert.match(teks, /Belum ada data kehadiran untuk hari ini\./);
      assert.doesNotMatch(teks, /libur/i);
    });
  });
});

// ---------------------------------------------------------------------------------------------
// Perbaikan hasil tinjauan ulang Codex
// ---------------------------------------------------------------------------------------------

const tick = (ms = 15) => new Promise((r) => { setTimeout(r, ms); });
const chipRiwayat = (layar) => cariSemua(layar.render(), (_el, n) => n === 'ChipTema').length;
const barisRiwayat = (id) => ({ id, status: 'SELESAI', catatan: null, created_at: '2026-12-16T05:00:00.000Z' });

describe('pemulihan memakai GET baru, bukan promise yang sedang berjalan (temuan 12)', () => {
  /** Refetch halaman 1 sedang jalan, pengguna di halaman 2, POST kehilangan jawaban. */
  async function siapkan({ bawaanKlien } = {}) {
    const keadaan = { fase: 'awal', lama: [], baru: [] };
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: (params, opsi) => {
        if (params.halaman === 1 && keadaan.fase === 'refetch') {
          return new Promise((res, rej) => {
            keadaan.lama.push({ res, signal: opsi.signal });
            opsi.signal?.addEventListener('abort', () => rej(new Error('dibatalkan')));
          });
        }
        if (params.halaman === 1 && keadaan.fase === 'pemulihan') {
          return new Promise((res, rej) => keadaan.baru.push({ res, rej, signal: opsi.signal }));
        }
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: params.halaman < 3 });
      },
      [ENDPOINT_POST]: new Error('Network Error'),
    });
    const layar = pasang(m.dialog.default, dialogProps(), { bawaanKlien });
    await tunggu(layar.klien);
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    keadaan.fase = 'refetch';
    layar.klien.refetchQueries({ queryKey: kunciRiwayat(USER, 4021, 1) });
    await tick();
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    layar.render();
    return { klien, layar, keadaan };
  }

  it('membatalkan GET halaman 1 yang berjalan (AbortSignal sampai ke HTTP), memicu GET BARU, dan Simpan terkunci sampai selesai', async () => {
    const { klien, layar, keadaan } = await siapkan();
    assert.equal(keadaan.lama.length, 1, 'refetch lama sedang berjalan');
    assert.equal(cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri !== null, true);
    keadaan.fase = 'pemulihan';
    klien.reset();
    const selesai = cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tick(30);
    // Yang lama dibatalkan, dan satu GET baru (bukan promise lama) halaman 1 dengan limit yang sama.
    assert.equal(keadaan.lama[0].signal.aborted, true);
    assert.equal(keadaan.baru.length, 1);
    assert.deepEqual(klien.panggilan.filter((p) => p.params.halaman === 1).map((p) => p.params), [{ limit: 10, halaman: 1 }]);
    // Selama GET baru belum selesai: kunci tetap, Simpan tertutup, panel pemulihan tampil.
    let pohon = layar.render();
    assert.ok(cariNama(pohon, 'PanelHasilTidakPasti').props.entri);
    assert.equal(simpanTombol(layar).props.disabled, true);
    kirimFormulir(layar);
    assert.equal(layar.kiriman.length, 1, 'tidak ada pengiriman kedua');
    // Jawaban basi dari GET lama yang terlambat tidak mengubah apa pun.
    keadaan.lama[0].res(riwayatHalaman(1));
    await tick();
    assert.ok(cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri);
    // GET baru selesai dengan catatan yang baru tersimpan di server.
    keadaan.baru[0].res(jawab([barisRiwayat(999), barisRiwayat(98)], {
      halaman: 1, limit: 10, ada_halaman_berikutnya: true, kode_catatan: ['HUBUNGI_WALI'],
    }));
    await selesai;
    await tunggu(layar.klien);
    pohon = layar.render();
    assert.equal(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, null);
    assert.equal(layar.klien.getQueryData(kunciRiwayat(USER, 4021, 1)).data[0].id, 999);
    // Yang tampil ialah halaman 1 dengan catatan terbaru (dua baris), dan Simpan terbuka kembali.
    assert.equal(chipRiwayat(layar), 2);
    assert.equal(tombol(layar.render(), 'Sebelumnya').props.disabled, true);
    assert.equal(simpanTombol(layar).props.disabled, false);
    layar.bongkar();
  });

  it('kontrol positif: tanpa pembatalan, fetchQuery memakai ulang promise yang berjalan dan tidak membuat GET baru', async () => {
    const { klien, layar, keadaan } = await siapkan();
    klien.reset();
    const janji = layar.klien.fetchQuery({
      queryKey: kunciRiwayat(USER, 4021, 1),
      queryFn: ({ signal }) => klien.get(ENDPOINT_RIWAYAT, { params: { limit: 10, halaman: 1 }, signal }),
      staleTime: 0,
    });
    await tick();
    assert.equal(klien.panggilan.length, 0, 'promise lama dipakai ulang');
    keadaan.lama[0].res(riwayatHalaman(1));
    await janji;
    layar.bongkar();
  });

  it('jawaban pemulihan yang bukan milik sesi dan murid yang sama, atau yang tidak menjadi data panel, tidak membuka kunci', async () => {
    const kasus = [
      ['sesi berganti', async (layar) => { m.kunci.penyimpanKunciHasilTidakPasti.bersihkan(); return layar; }],
      ['murid berganti', async (layar) => { layar.render(dialogProps({}, { murid: { siswaId: 5000, nama: 'Lain', kelas: 'X-B' } })); }],
      ['cache dihapus sebelum jawaban menjadi data panel', async (layar) => {
        layar.klien.getQueryCache().remove(layar.klien.getQueryCache().find({ queryKey: kunciRiwayat(USER, 4021, 1) }));
      }],
    ];
    for (const [nama, ubah] of kasus) {
      m.kunci.penyimpanKunciHasilTidakPasti.bersihkan();
      const { layar, keadaan } = await siapkan();
      keadaan.fase = 'pemulihan';
      const kunciPanel = 'kepala-sekolah-tindak-lanjut:7:4021';
      assert.ok(m.kunci.penyimpanKunciHasilTidakPasti.ambil(kunciPanel), `${nama}: kunci terpasang`);
      const selesai = cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
      await tick(30);
      await ubah(layar);
      keadaan.baru[0].res(riwayatHalaman(1));
      const hasil = await selesai;
      if (nama === 'sesi berganti') {
        // Sesi berganti: seluruh kunci milik sesi lama sudah dibersihkan, jadi tidak ada yang bisa dibuka.
        assert.equal(m.kunci.penyimpanKunciHasilTidakPasti.ambil(kunciPanel), null, nama);
      } else {
        assert.equal(hasil.berhasil, false, nama);
        assert.ok(m.kunci.penyimpanKunciHasilTidakPasti.ambil(kunciPanel), `${nama}: kunci tetap`);
      }
      layar.bongkar();
    }
  });

  it('GET pemulihan memakai retensi riwayat (60 detik) walau klien aplikasi memberi lima menit', async () => {
    const { layar, keadaan } = await siapkan({ bawaanKlien: { gcTime: 300_000 } });
    const kunciHalaman1 = kunciRiwayat(USER, 4021, 1);
    const kueri = layar.klien.getQueryCache().find({ queryKey: kunciHalaman1 });
    layar.klien.getQueryCache().remove(kueri);
    keadaan.fase = 'pemulihan';
    const selesai = cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tick(30);
    assert.equal(layar.klien.getQueryCache().find({ queryKey: kunciHalaman1 }).gcTime, 60_000);
    keadaan.baru[0].res(riwayatHalaman(1));
    await selesai;
    layar.bongkar();
  });
});

describe('akses ditolak dan audit gagal disatukan: GET aktif, GET pemulihan, dan POST (temuan 14)', () => {
  it('403 pada GET pemulihan: riwayat disembunyikan, navigasi ke halaman terlarang, tanpa retry, kunci tetap', async () => {
    const keadaan = { pemulihan: false };
    const klien = buatKlien({
      [ENDPOINT_RIWAYAT]: (params) => {
        if (params.halaman === 1 && keadaan.pemulihan) return galat(403, { kode: 'AKSES_DITOLAK' });
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true });
      },
      [ENDPOINT_POST]: new Error('Network Error'),
    });
    // Klien aplikasi mengulang kueri 3 kali; pemulihan wajib menetapkan retry sendiri.
    const layar = pasang(m.dialog.default, dialogProps(), { bawaanKlien: { retry: 3, retryDelay: 1 } });
    await tunggu(layar.klien);
    tombol(layar.render(), 'Berikutnya').props.onClick();
    layar.render();
    await tunggu(layar.klien);
    assert.equal(chipRiwayat(layar), 1, 'riwayat halaman 2 tampil sebelum pemulihan');
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    keadaan.pemulihan = true;
    klien.reset();
    await cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tick(40);
    const pohon = layar.render();
    assert.equal(klien.panggilan.filter((p) => p.params.halaman === 1).length, 1, 'tidak ada retry pada 403');
    assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
    assert.equal(chipRiwayat(layar), 0, 'riwayat lama tidak dirender');
    assert.ok(cariNama(pohon, 'GalatKartu'));
    assert.ok(cariNama(pohon, 'PanelHasilTidakPasti').props.entri, 'kunci tetap');
    assert.equal(simpanTombol(layar).props.disabled, true);
    layar.bongkar();
  });

  it('pemulihan yang kemudian berhasil menampilkan riwayat lagi dan membuka kunci', async () => {
    const keadaan = { pemulihan: 'galat' };
    buatKlien({
      [ENDPOINT_RIWAYAT]: (params) => {
        if (params.halaman === 1 && keadaan.pemulihan === 'galat') return galat(403, { kode: 'AKSES_DITOLAK' });
        return riwayatHalaman(params.halaman, { ada_halaman_berikutnya: true });
      },
      [ENDPOINT_POST]: new Error('Network Error'),
    });
    keadaan.pemulihan = 'normal';
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((err) => opsi.onError(err, layar.kiriman[0], lingkunganSesi()));
    keadaan.pemulihan = 'galat';
    await cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    assert.equal(chipRiwayat(layar), 0);
    keadaan.pemulihan = 'normal';
    await cariNama(layar.render(), 'PanelHasilTidakPasti').props.onMuatUlang();
    await tunggu(layar.klien);
    assert.equal(cariNama(layar.render(), 'PanelHasilTidakPasti').props.entri, null);
    assert.equal(chipRiwayat(layar), 1);
    layar.bongkar();
  });

  it('POST 403 dan POST 503 audit menyembunyikan riwayat yang sudah tampil', async () => {
    const kasus = [
      [galat(403, { kode: 'AKSES_DITOLAK' }), null],
      [galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }), 'Audit akses sementara tidak tersedia. Coba lagi nanti.'],
    ];
    for (const [err, pesan] of kasus) {
      buatKlien({ [ENDPOINT_RIWAYAT]: riwayatHalaman(1), [ENDPOINT_POST]: err });
      const layar = pasang(m.dialog.default, dialogProps());
      await tunggu(layar.klien);
      assert.equal(chipRiwayat(layar), 1);
      pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
      kirimFormulir(layar);
      const opsi = layar.opsiMutasi.at(-1);
      await opsi.mutationFn(layar.kiriman[0]).catch((e) => opsi.onError(e, layar.kiriman[0], lingkunganSesi()));
      const pohon = layar.render();
      assert.equal(chipRiwayat(layar), 0, `riwayat disembunyikan (${pesan ?? '403'})`);
      assert.ok(cariNama(pohon, 'GalatKartu'));
      if (pesan) assert.equal(cariNama(pohon, 'GalatKartu').props.pesan, pesan);
      else assert.deepEqual(layar.navigasi.at(-1), ['/forbidden', { replace: true }]);
      layar.bongkar();
    }
  });

  it('"Coba lagi" pada riwayat tersembunyi memuat ulang dan menampilkannya kembali', async () => {
    buatKlien({
      [ENDPOINT_RIWAYAT]: riwayatHalaman(1),
      [ENDPOINT_POST]: galat(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }),
    });
    const layar = pasang(m.dialog.default, dialogProps());
    await tunggu(layar.klien);
    pilihMedan(layar, 'Status tindak lanjut', 'SELESAI');
    kirimFormulir(layar);
    const opsi = layar.opsiMutasi.at(-1);
    await opsi.mutationFn(layar.kiriman[0]).catch((e) => opsi.onError(e, layar.kiriman[0], lingkunganSesi()));
    assert.equal(chipRiwayat(layar), 0);
    cariNama(layar.render(), 'GalatKartu').props.onUlang();
    await tunggu(layar.klien);
    assert.equal(chipRiwayat(layar), 1);
    layar.bongkar();
  });
});

describe('hasil tersimpan sebelumnya dinyatakan saat penyegaran gagal (temuan 20)', () => {
  it('Kehadiran Murid: tabel per kelas lama tampil dengan pernyataan, pemilih tanggal di luar kartu', async () => {
    let gagal = false;
    buatKlien({
      [JALUR.tren]: jawab([]),
      [JALUR.perKelas]: () => (gagal ? galat(500, { msg: 'Gangguan sementara.' }) : jawab(kelasBanyak(5), { sifat_hari: 'MASUK_KBM', tanggal: HARI_INI })),
    });
    const layar = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 2 });
    await tunggu(layar.klien);
    let kartu = kartuJudul(layar.render(), 'Alpa per kelas');
    assert.equal(kartu.props.hasilTersimpan, true);
    assert.equal(kartu.props.galat, '');
    gagal = true;
    await layar.klien.refetchQueries({ queryKey: kunciPerKelas(USER, HARI_INI) });
    await tunggu(layar.klien);
    const pohon = layar.render();
    kartu = kartuJudul(pohon, 'Alpa per kelas');
    assert.equal(kartu.props.galat, 'Gangguan sementara.');
    assert.equal(kartu.props.hasilTersimpan, true);
    // Dijalankan sungguhan: tabel lama tampil bersama pernyataan dan galat.
    globalThis.__uji = {};
    const kartuNyata = renderDangkal(m.kartu.default, kartu.props).render();
    assert.equal(teksPohon(cariNama(kartuNyata, 'Alert')), 'Pembaruan terakhir gagal, angka di bawah hasil tersimpan sebelumnya.');
    assert.ok(cariSemua(kartuNyata, (_el, n) => n === 'TableRow').length >= 6);
    // Kontrol tanggal berada di luar kartu hasil.
    assert.equal(cariSemua(kartu.props.children, (_el, n) => n === 'PemilihTanggal').length, 0);
    assert.ok(cariNama(pohon, 'PemilihTanggal'));
    layar.bongkar();
  });

  it('tanpa hasil sebelumnya, galat tidak menyajikan angka apa pun', async () => {
    buatKlien({ [JALUR.tren]: jawab([]), [JALUR.perKelas]: galat(400, { msg: 'Ditolak.' }) });
    const layar = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 2 });
    await tunggu(layar.klien);
    const kartu = kartuJudul(layar.render(), 'Alpa per kelas');
    assert.equal(kartu.props.hasilTersimpan, false);
    globalThis.__uji = {};
    assert.equal(cariSemua(renderDangkal(m.kartu.default, kartu.props).render(), (_el, n) => n === 'TableRow').length, 0);
    layar.bongkar();
  });

  it('tren Ringkasan dan tren Kehadiran Murid: grafik lama dinyatakan sebagai hasil tersimpan', async () => {
    let gagal = false;
    const tren = () => (gagal ? galat(500, { msg: 'Gangguan.' }) : jawab([{
      tanggal: HARI_INI, sifat_hari: 'MASUK_KBM', hadir: 10, sakit: 0, izin: 0, alpa: 1, total: 11,
    }]));
    buatKlien({ [JALUR.ringkasan]: ringkasanPenuh(), [JALUR.tren]: tren, [JALUR.perKelas]: jawab([]) });
    const a = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3 });
    await tunggu(a.klien);
    gagal = true;
    await a.klien.refetchQueries({ queryKey: kunciTren(USER, 7) });
    await tunggu(a.klien);
    const k = kartuJudul(a.render(), 'Tren kehadiran 7 hari');
    assert.equal(k.props.galat, 'Gangguan.');
    assert.equal(k.props.hasilTersimpan, true);
    a.bongkar();
  });

  it('PMB: hasil lama dinyatakan sebagai hasil tersimpan saat penyegaran gagal', async () => {
    let gagal = false;
    buatKlien({
      [JALUR.pmb]: () => (gagal ? galat(500, { msg: 'Gangguan.' }) : jawab({
        periode: { id: 'p', nama: 'PMB 2027' }, total_pendaftar: 3, menunggu_verifikasi: 1, diterima: 1, berkas: {}, gelombang: [],
      })),
    });
    const layar = pasang(m.pmb.PmbPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    gagal = true;
    await layar.klien.refetchQueries({ queryKey: ['kepala-sekolah', USER, 'pmb'] });
    await tunggu(layar.klien);
    const kartu = semuaKartu(layar.render())[0];
    assert.equal(kartu.props.galat, 'Gangguan.');
    assert.equal(kartu.props.hasilTersimpan, true);
    layar.bongkar();
  });
});

describe('rentang campuran libur dan hari masuk tanpa angka tetap rinci (temuan 17)', () => {
  const kosong = { hadir: null, sakit: null, izin: null, alpa: null, total: null };
  const rentang = () => Array.from({ length: 7 }, (_v, i) => ({
    tanggal: `2026-12-${String(10 + i).padStart(2, '0')}`, sifat_hari: i < 3 ? 'LIBUR' : 'MASUK_KBM', ...kosong,
  }));

  it('Ringkasan dan Kehadiran Murid menyertakan grafik dengan kedua penanda dan tabel, bukan hanya satu kalimat', async () => {
    buatKlien({ [JALUR.ringkasan]: ringkasanPenuh(), [JALUR.tren]: jawab(rentang()), [JALUR.perKelas]: jawab([]) });
    const a = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3 });
    await tunggu(a.klien);
    const polaA = cariNama(a.render(), 'GrafikTren').props.tren;
    assert.equal(polaA.titik.length, 7);
    assert.equal(polaA.titik.filter((t) => t.libur).length, 3);
    assert.equal(polaA.titik.filter((t) => t.tanpaData).length, 4);
    a.bongkar();

    buatKlien({ [JALUR.tren]: jawab(rentang()), [JALUR.perKelas]: jawab([]) });
    const b = pasang(m.kehadiran.KehadiranMuridPage, {}, { jumlahKueri: 2 });
    await tunggu(b.klien);
    const polaB = cariNama(b.render(), 'GrafikTren').props.tren;
    assert.equal(polaB.titik.length, 7);
    assert.ok(teksSemua(b.render()).some((t) => /Belum ada data kehadiran pada 7 hari terakhir/.test(t)));
    b.bongkar();
  });

  it('GrafikTren menampilkan tabel tanggal dan status untuk rentang tanpa angka', () => {
    globalThis.__uji = {};
    const titik = rentang().map((t) => ({
      tanggal: t.tanggal, label: t.tanggal, hari: Number(t.tanggal.slice(8)), libur: t.sifat_hari === 'LIBUR', tanpaData: t.sifat_hari !== 'LIBUR', hadir: null, sakit: null, izin: null, alpa: null, total: null,
    }));
    const r = renderDangkal(m.grafik.default, { tren: { titik, totalTerbesar: 0 } });
    const pohon = r.render();
    cariSemua(pohon, (_el, n) => n === 'Button')[0].props.onClick();
    const sel = cariSemua(r.render(), (el) => el.type === 'td').map((el) => teksPohon(el));
    assert.equal(sel.filter((x) => x === 'Libur').length, 3);
    assert.equal(sel.filter((x) => x === 'Belum ada data kehadiran').length, 4);
  });
});

describe('tab Murid Perlu Perhatian: tiga panel dengan id tetap (temuan 18)', () => {
  it('setiap aria-controls punya target; hanya panel aktif berisi dan tidak hidden; jumlah GET tetap satu', async () => {
    const klien = buatKlien({ [JALUR.perhatian]: jawab([murid(1)], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 1 });
    await tunggu(layar.klien);
    const tampil = () => {
      const pohon = layar.render();
      const panel = cariSemua(pohon, (el) => el.props.role === 'tabpanel');
      const tab = cariSemua(pohon, (_el, n) => n === 'Tab');
      return { pohon, panel, tab };
    };
    let { panel, tab } = tampil();
    assert.equal(panel.length, 3);
    assert.deepEqual(new Set(panel.map((p) => p.props.id)), new Set(tab.map((t) => t.props['aria-controls'])));
    assert.deepEqual(panel.map((p) => Boolean(p.props.hidden)), [false, true, true]);
    assert.deepEqual(panel.map((p) => semuaKartu(p.props.children).length), [1, 0, 0]);
    panel.forEach((p) => assert.equal(p.props['aria-labelledby'], tab.find((t) => t.props['aria-controls'] === p.props.id).props.id));
    assert.equal(klien.panggilan.length, 1);
    // Tab lain aktif: panel dan targetnya tetap ada, isi berpindah, hanya satu GET tambahan.
    klien.reset();
    cariNama(layar.render(), 'Tabs').props.onChange({}, 'terlambat');
    ({ panel, tab } = tampil());
    await tunggu(layar.klien);
    ({ panel, tab } = tampil());
    assert.deepEqual(panel.map((p) => Boolean(p.props.hidden)), [true, true, false]);
    assert.deepEqual(panel.map((p) => semuaKartu(p.props.children).length), [0, 0, 1]);
    assert.deepEqual(new Set(panel.map((p) => p.props.id)), new Set(tab.map((t) => t.props['aria-controls'])));
    assert.equal(klien.panggilan.length, 1);
    layar.bongkar();
  });

  it('kolom Jumlah Absen Tinggi menampilkan bulan sebagai nama bulan dan tahun', async () => {
    buatKlien({ [JALUR.perhatian]: jawab([murid(1, { jumlah: 4, hari_sekolah: 20, bulan: '2026-12-01', persen_alpa: 20 })], { jenis: 'tinggi', halaman: 1, ada_halaman_berikutnya: false }) });
    const layar = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 1, search: '?jenis=tinggi' });
    await tunggu(layar.klien);
    const sel = cariSemua(layar.render(), (_el, n) => n === 'TableCell').map((el) => teksPohon(el));
    assert.ok(sel.some((t) => t.includes('4 dari 20 hari sekolah') && t.includes('Des 2026')), sel.join(' | '));
    assert.ok(!sel.some((t) => t.includes('2026-12-01')));
    layar.bongkar();
  });
});

describe('label jabatan dan nama sekolah (SS-W)', () => {
  const KASUS = [
    ['MI', 'Kepala Madrasah', 'kepala madrasah'], ['MTs', 'Kepala Madrasah', 'kepala madrasah'], ['MA', 'Kepala Madrasah', 'kepala madrasah'],
    ['SD', 'Kepala Sekolah', 'kepala sekolah'], ['SMP', 'Kepala Sekolah', 'kepala sekolah'], ['SMA', 'Kepala Sekolah', 'kepala sekolah'],
    ['SMK', 'Kepala Sekolah', 'kepala sekolah'], ['MAK', 'Kepala Sekolah', 'kepala sekolah'],
    [null, 'Kepala Sekolah', 'kepala sekolah'], [undefined, 'Kepala Sekolah', 'kepala sekolah'], ['mts', 'Kepala Sekolah', 'kepala sekolah'],
  ];
  const peta = () => ({
    [JALUR.ringkasan]: ringkasanPenuh(),
    [JALUR.tren]: jawab([]),
    [JALUR.perKelas]: jawab(kelasBanyak(2), { sifat_hari: 'MASUK_KBM' }),
  });

  it('Ringkasan: judul tab, deskripsi, pintasan, dan subjudul kepala halaman mengikuti bentuk pendidikan', async () => {
    for (const [bentuk, besar, kecil] of KASUS) {
      buatKlien(peta());
      const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3, pengguna: { bentukPendidikan: bentuk, sekolahNama: 'MTs Contoh' } });
      await tunggu(layar.klien);
      const pohon = layar.render();
      const wadah = cariNama(pohon, 'PageContainer').props;
      assert.equal(wadah.title, `Ringkasan ${besar}`, String(bentuk));
      assert.equal(wadah.description, `Ringkasan sekolah untuk ${kecil}`);
      assert.equal(cariSemua(pohon, (el) => el.props.component === 'nav')[0].props['aria-label'], `Pintasan dashboard ${kecil}`);
      const kepala = cariNama(pohon, 'KepalaRingkasan').props;
      assert.equal(kepala.jabatan, besar);
      assert.equal(kepala.namaSekolah, 'MTs Contoh');
      layar.bongkar();
    }
  });

  it('Ringkasan: judul tab tidak lagi memuat "Kepala Sekolah" tetap untuk madrasah', async () => {
    buatKlien(peta());
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3, pengguna: { bentukPendidikan: 'MA' } });
    await tunggu(layar.klien);
    assert.doesNotMatch(JSON.stringify(cariNama(layar.render(), 'PageContainer').props.title), /Kepala Sekolah/);
    layar.bongkar();
  });

  it('Ringkasan: sesi lama tanpa bidang sekolah memakai cadangan dan tanpa nama sekolah', async () => {
    buatKlien(peta());
    const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3 });
    await tunggu(layar.klien);
    const pohon = layar.render();
    assert.equal(cariNama(pohon, 'PageContainer').props.title, 'Ringkasan Kepala Sekolah');
    assert.equal(cariNama(pohon, 'KepalaRingkasan').props.namaSekolah, null);
    layar.bongkar();
  });

  it('Ringkasan: nama sekolah dipangkas dan nama kosong menjadi tidak ada', async () => {
    for (const [nilai, hasil] of [['  MTs Contoh  ', 'MTs Contoh'], ['   ', null], ['', null], [null, null], [42, null]]) {
      buatKlien(peta());
      const layar = pasang(m.ringkasan.RingkasanKepalaSekolah, {}, { jumlahKueri: 3, pengguna: { sekolahNama: nilai } });
      await tunggu(layar.klien);
      assert.equal(cariNama(layar.render(), 'KepalaRingkasan').props.namaSekolah, hasil, String(nilai));
      layar.bongkar();
    }
  });

  describe('kepala halaman Ringkasan', () => {
    const render = (props) => {
      globalThis.__uji = { ...globalThis.__uji, state: { user: {} } };
      return renderDangkal(m.kepala.default, { data: undefined, meta: undefined, ...props }).render();
    };
    const subjudul = (pohon) => cariSemua(pohon, (_el, n) => n === 'Typography').map((el) => teksPohon(el));

    it('subjudul "Dashboard <jabatan>" dan nama sekolah satu baris di bawah judul', () => {
      const pohon = render({ jabatan: 'Kepala Madrasah', namaSekolah: 'MTs Contoh' });
      const daftar = subjudul(pohon);
      assert.deepEqual(daftar.slice(0, 3), ['Ringkasan', 'MTs Contoh', 'Dashboard Kepala Madrasah']);
      const nama = cariSemua(pohon, (el) => el.props.title === 'MTs Contoh')[0];
      assert.equal(nama.props.noWrap, true, 'satu baris, elipsis, tanpa gulir mendatar');
    });

    it('nama sangat panjang: dipotong elipsis dan tidak melebarkan halaman (minWidth 0 pada pembungkus dan nama), nama utuh di title', () => {
      const panjang = 'Madrasah Tsanawiyah Negeri Contoh Yang Sangat Panjang Namanya Tanpa Spasi Berarti '.repeat(6).trim();
      const pohon = render({ jabatan: 'Kepala Madrasah', namaSekolah: panjang });
      const nama = cariSemua(pohon, (el) => el.props.title === panjang)[0];
      assert.equal(nama.props.noWrap, true, 'noWrap = overflow hidden, ellipsis, nowrap');
      assert.equal(nama.props.sx.minWidth, 0, 'anak flex boleh menyusut di bawah lebar teksnya');
      assert.equal(nama.props.sx.maxWidth, '100%');
      const kepala = cariSemua(pohon, (el) => el.props.component === 'header')[0];
      assert.equal(kepala.props.sx.minWidth, 0);
      assert.equal(kepala.props.sx.maxWidth, '100%');
      assert.equal(teksPohon(nama), panjang, 'teks utuh tetap ada di DOM');
    });

    it('PageWrapper (anak flex yang menampung halaman) memakai minWidth 0 supaya konten tidak melebarkan halaman', () => {
      const tataLetak = readFileSync(fileURLToPath(new URL('../../../layouts/full/FullLayout.jsx', import.meta.url)), 'utf8');
      const blok = tataLetak.match(/const PageWrapper = styled\('div'\)\(\(\{ theme \}\) => \(\{[\s\S]*?\}\)\);/)[0];
      assert.match(blok, /display: 'flex'/);
      assert.match(blok, /minWidth: 0,/);
      const utama = tataLetak.match(/const MainWrapper = styled\('div'\)\(\(\) => \(\{[\s\S]*?\}\)\);/)[0];
      assert.match(utama, /display: 'flex'/, 'MainWrapper adalah penampung flex yang membuat PageWrapper anak flex');
    });

    it('tanpa nama sekolah, barisnya tidak ada; tanpa jabatan, cadangan Kepala Sekolah', () => {
      const daftar = subjudul(render({}));
      assert.deepEqual(daftar.slice(0, 2), ['Ringkasan', 'Dashboard Kepala Sekolah']);
      assert.equal(cariSemua(render({ namaSekolah: null }), (el) => el.props.noWrap === true).length, 0);
    });

    it('nama sekolah tetap tampil bersama tanggal dan status hari', () => {
      const data = { hari: { status: 'ok', tanggal: HARI_INI, sifat: 'MASUK_KBM', label: 'Hari masuk' }, semester: { status: 'belum_diatur' }, pekan_efektif: { status: 'belum_diatur' } };
      const pohon = render({ data, namaSekolah: 'MTs Contoh', jabatan: 'Kepala Madrasah' });
      const teks = teksPohon(pohon);
      assert.match(teks, /MTs Contoh/);
      assert.ok(cariNama(pohon, 'ChipTema'), 'status hari tetap');
    });
  });

  it('Murid Perlu Perhatian dan Bantuan: deskripsi halaman mengikuti bentuk', async () => {
    for (const [bentuk, , kecil] of KASUS) {
      buatKlien({ [JALUR.perhatian]: jawab([], { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false }) });
      const a = pasang(m.perhatian.MuridPerluPerhatianPage, {}, { jumlahKueri: 1, pengguna: { bentukPendidikan: bentuk } });
      assert.equal(cariNama(a.render(), 'PageContainer').props.description, `Daftar murid yang perlu perhatian ${kecil}`, String(bentuk));
      a.bongkar();
      const b = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1, pengguna: { bentukPendidikan: bentuk } });
      assert.equal(cariNama(b.render(), 'PageContainer').props.description, `Arti angka dan asal data dashboard ${kecil}`);
      b.bongkar();
    }
  });

  it('Bantuan: kalimat tentang izin menyebut jabatan menurut bentuk, tanpa sisa "kepala sekolah" untuk madrasah', () => {
    buatKlien();
    const madrasah = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1, pengguna: { bentukPendidikan: 'MTs' } });
    const teksMadrasah = teksSemua(madrasah.render()).join(' | ');
    assert.match(teksMadrasah, /kepala madrasah tidak memutus izin di sini\./);
    assert.doesNotMatch(teksMadrasah, /kepala sekolah/i);
    madrasah.bongkar();
    const biasa = pasang(m.bantuan.BantuanPage, {}, { jumlahKueri: 1, pengguna: { bentukPendidikan: 'SMA' } });
    assert.match(teksSemua(biasa.render()).join(' | '), /kepala sekolah tidak memutus izin di sini\./);
    biasa.bongkar();
  });
});
