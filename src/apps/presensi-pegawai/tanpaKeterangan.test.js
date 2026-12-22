// PEG-TK1900: "Tanpa keterangan", "Tidak presensi pulang", dan batas presensi masuk. Data di bawah adalah jawaban HTTP
// nyata backend a540267f (catatan kontrak 22 Des 2026, nama karangan), tanpa `catatan` dan `meta.cara_hitung`. Uji
// memeriksa yang tampil di layar; komponen lokal diperluas sampai teksnya.
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;
before(async () => {
  m = await muatModulUji(
    {
      aturan: 'src/apps/presensi-pegawai/aturanPresensi.js',
      api: 'src/apps/presensi-pegawai/apiPresensiPegawai.js',
      alur: 'src/apps/presensi-pegawai/alurPresensi.js',
      hariIni: 'src/views/apps/presensi-pegawai/PresensiHariIni.jsx',
      daftarRiwayat: 'src/apps/presensi-pegawai/DaftarRiwayat.jsx',
      dasbor: 'src/apps/guru-sekolah/dasbor/presensiDasbor.js',
      kartuDasbor: 'src/apps/guru-sekolah/dasbor/KartuPresensiDasbor.jsx',
      guru: 'src/apps/guru-sekolah/presensi/aturanPresensiGuru.js',
      kartuGuru: 'src/apps/guru-sekolah/presensi/KartuHariIni.jsx',
      riwayatGuru: 'src/apps/guru-sekolah/presensi/KartuRiwayat.jsx',
      kepala: 'src/views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx',
      perhatian: 'src/apps/kepala-sekolah/pegawai/PerluPerhatianPegawai.jsx',
      petak: 'src/apps/kepala-sekolah/pegawai/PegawaiHariIni.jsx',
      tabel: 'src/apps/kepala-sekolah/pegawai/TabelPegawai.jsx',
      pegawai: 'src/apps/kepala-sekolah/pegawai/aturanPegawai.js',
      riwayatPegawai: 'src/apps/presensi-pegawai/kepala/DialogRiwayatPegawai.jsx',
      koreksi: 'src/apps/presensi-pegawai/kepala/DialogKoreksi.jsx',
      ringkasan: 'src/apps/kepala-sekolah/ringkasan/aturanRingkasan.js',
      angka: 'src/apps/kepala-sekolah/ringkasan/AngkaUtama.jsx',
      garis: 'src/apps/kepala-sekolah/ringkasan/GarisMini.jsx',
      k1: 'src/apps/kepala-sekolah/ringkasan/aturanK1.js',
      usePresensi: 'src/apps/guru-sekolah/dasbor/usePresensiDasbor.js',
    },
    {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': `export default {
          get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a),
        };`,
        'hooks/useSchoolTimezone$': "export const useSchoolTimezone = () => 'Asia/Jakarta';",
        'hooks/useLogout$': 'export default () => () => {};',
      },
    },
  );
});

const klienDibuat = [];
const dibongkar = [];
beforeEach(() => { globalThis.__uji = { state: { user: { userId: 7, accessToken: null } }, useQuery: () => ({}) }; });
after(() => { dibongkar.forEach((f) => f()); klienDibuat.forEach((qc) => qc.clear()); });

// ---------------------------------------------------------------------------------------------
// Payload kontrak
// ---------------------------------------------------------------------------------------------

/** 1. hari-ini sebelum batas (18.30). */
const SEBELUM_BATAS = {
  tanggal: '2026-12-21', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00',
  toleransi_menit: 15, lokasi_sekolah_diatur: true, pengaturan_lengkap: true, boleh_pulang: false, masuk_dibuka_pukul: '06:00',
  boleh_masuk: true, lewat_batas: false, batas_presensi_pukul: '19:00', waktu_server: '2026-12-21T11:30:00.000Z', id: null,
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, jarak_m: null, akurasi_m: null, tanda: [],
  sumber: null, tanpa_keterangan: false, tanpa_pulang: false, status_harian: 'BELUM_PRESENSI',
};
/** 2. sesudah batas, Tanpa Keterangan. */
const TANPA_KET = {
  ...SEBELUM_BATAS, boleh_masuk: false, lewat_batas: true, waktu_server: '2026-12-21T12:30:00.000Z', tanpa_keterangan: true,
};
/** 3. POST masuk sesudah batas. */
const TOLAK = {
  msg: 'Batas presensi hari ini sudah lewat (pukul 19.00). Hubungi kepala sekolah untuk koreksi.',
  kode: 'LEWAT_BATAS_PRESENSI', batas_presensi_pukul: '19:00',
};
/** 4. sesudah batas, sudah masuk tanpa pulang. */
const TANPA_PULANG = {
  ...TANPA_KET, keadaan: 'SUDAH_MASUK', status: 'HADIR', boleh_pulang: true, id: '7e49317b-4340-47ea-863f-2ba3707e445f',
  masuk_at: '2026-12-21T00:00:00.000Z', terlambat_menit: 0, hasil_lokasi: 'DALAM', sumber: 'APLIKASI',
  tanpa_keterangan: false, tanpa_pulang: true, status_harian: 'HADIR',
};
/** 5. sesudah batas, sekolah tanpa satu pun presensi: lewat batas tetapi bukan Tanpa Keterangan. */
const LEWAT_BUKAN_TK = { ...TANPA_KET, tanpa_keterangan: false };

const baris = (ekstra) => ({
  status: 'BELUM_PRESENSI', id: null, masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null,
  jarak_m: null, akurasi_m: null, tanda: [], sumber: null, tanpa_keterangan: false, tanpa_pulang: false, ...ekstra,
});
const HADIR = {
  status: 'HADIR', id: '7e49317b-4340-47ea-863f-2ba3707e445f', masuk_at: '2026-12-21T00:00:00.000Z', terlambat_menit: 0,
  hasil_lokasi: 'DALAM', sumber: 'APLIKASI',
};
/** 6. rekap harian kepala sekolah. */
const REKAP = {
  tanggal: '2026-12-21', zona: 'Asia/Jakarta',
  ringkasan: { total: 2, HADIR: 1, TERLAMBAT: 0, IZIN: 0, SAKIT: 0, BELUM_PRESENSI: 1, LIBUR: 0, TANPA_KETERANGAN: 1 },
  daftar: [
    baris({ pegawai_id: 111158, nama: 'Guru Contoh Kosong', kategori: 'Guru', jabatan: null, tanggal: '2026-12-21', tanpa_keterangan: true }),
    baris({ ...HADIR, pegawai_id: 111157, nama: 'Guru Contoh Masuk', kategori: 'Guru', jabatan: null, tanggal: '2026-12-21', tanpa_pulang: true }),
  ],
  tanpa_pulang_jumlah: 1, presensi_mulai: '2026-12-17',
};
/** 7 dan 8. riwayat 17 sampai 21 Des (daftar sama untuk riwayat sendiri dan riwayat pegawai). */
const DAFTAR_RIWAYAT = [
  baris({ tanggal: '2026-12-17', tanpa_keterangan: true }),
  baris({ tanggal: '2026-12-18', tanpa_keterangan: true }),
  baris({ tanggal: '2026-12-19' }),
  baris({ tanggal: '2026-12-20', status: 'LIBUR' }),
  baris({ tanggal: '2026-12-21', tanpa_keterangan: true }),
];
/** 9. tren 3 hari. */
const blok = (angka) => ({ wajib: 0, hadir: 0, terlambat: 0, izin: 0, sakit: 0, belum_tercatat: 0, tanpa_keterangan: 0, ...angka });
const KOSONG = Object.fromEntries(Object.keys(blok()).map((k) => [k, null]));
const TITIK = [
  { tanggal: '2026-12-19', libur: false, guru: blok({ wajib: 2, belum_tercatat: 2 }), staf: blok() },
  { tanggal: '2026-12-20', libur: true, guru: KOSONG, staf: KOSONG },
  { tanggal: '2026-12-21', libur: false, guru: blok({ wajib: 2, hadir: 1, belum_tercatat: 1, tanpa_keterangan: 1 }), staf: blok() },
];
/** 10. daftar terlambat 7 hari. */
const butirTerlambat = (ekstra) => ({ jabatan: null, peran: 'guru', kali_terlambat: 0, hari_wajib: 4, terlambat_terakhir: null, ...ekstra });
const TERLAMBAT = {
  dari: '2026-12-15', sampai: '2026-12-21', hari: 7, zona: 'Asia/Jakarta', hari_wajib: 4,
  daftar: [
    butirTerlambat({ pegawai_id: 111158, nama: 'Guru Contoh Kosong', kali_tanpa_keterangan: 3, kali_tanpa_pulang: 0 }),
    butirTerlambat({ pegawai_id: 111157, nama: 'Guru Contoh Masuk', kali_tanpa_keterangan: 0, kali_tanpa_pulang: 3 }),
  ],
};

/** Jawaban backend lama: kunci PEG-TK1900 tidak ada sama sekali. */
const KUNCI_BARU = [
  'lewat_batas', 'batas_presensi_pukul', 'tanpa_keterangan', 'tanpa_pulang', 'TANPA_KETERANGAN', 'tanpa_pulang_jumlah',
  'kali_tanpa_keterangan', 'kali_tanpa_pulang',
];
const lama = (nilai) => {
  if (Array.isArray(nilai)) return nilai.map(lama);
  if (!nilai || typeof nilai !== 'object') return nilai;
  return Object.fromEntries(Object.entries(nilai).filter(([k]) => !KUNCI_BARU.includes(k)).map(([k, v]) => [k, lama(v)]));
};
/** Kunci ada tetapi nilainya bukan boolean true atau bilangan bulat positif. */
const RUSAK = ['true', 1, 0, -1, null, NaN, '3', {}, 2.5];

// ---------------------------------------------------------------------------------------------
// Alat: teks yang tampil, termasuk isi komponen lokal, `title`, dan `aria-label`
// ---------------------------------------------------------------------------------------------

function tampil(node) {
  if (Array.isArray(node)) return node.map(tampil).join('');
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!node?.$$typeof) return '';
  let tipe = node.type;
  while (tipe && typeof tipe === 'object') tipe = tipe.type ?? tipe.render;
  // Komponen berkelas (Helmet) tidak dirender: hanya prop-nya yang dibaca.
  if (tipe?.prototype?.isReactComponent) return tampil(node.props.children);
  if (typeof tipe === 'function') {
    const layar = renderDangkal(tipe, node.props);
    dibongkar.push(layar.bongkar);
    const pohon = layar.render();
    // Komponen tiruan (MUI, ikon) mengembalikan null: isinya dibaca dari prop-nya.
    if (pohon !== null) return tampil(pohon);
    return Object.entries(node.props ?? {}).map(([k, v]) => (k === 'children' || typeof v === 'object' ? tampil(v) : '')).join('');
  }
  const { children, title } = node.props;
  const label = node.props['aria-label'];
  return `${title ? `[${title}]` : ''}${label ? `[${label}]` : ''}${tampil(children)}|`;
}
const rata = (node) => tampil(node).replaceAll('|', '');
const layarDari = (komponen, props, useQuery) => {
  if (useQuery) globalThis.__uji.useQuery = useQuery;
  const layar = renderDangkal(komponen, props);
  dibongkar.push(layar.bongkar);
  return layar.render();
};
const hasilKueri = (data) => () => ({ data, isPending: false, isError: false, isFetching: false, refetch: () => {} });
const tanpaSisa = (teks) => assert.doesNotMatch(teks, /NaN|undefined|null|\[object/);

// ---------------------------------------------------------------------------------------------
// Hari ini: layar Presensi Hari Ini, dasbor guru, dan halaman Presensi guru
// ---------------------------------------------------------------------------------------------

const layarHariIni = (data, klien) => {
  const qc = new QueryClient();
  klienDibuat.push(qc);
  globalThis.__klien = klien;
  globalThis.__uji.queryClient = qc;
  globalThis.__uji.useQuery = hasilKueri(data);
  const layar = renderDangkal(m.hariIni.default, {});
  dibongkar.push(layar.bongkar);
  return { layar, qc };
};
const tombol = (pohon) => cariSemua(pohon, (el, n) => n === 'Button' && el.props.fullWidth)[0];
/** Layar memuat jam berjalan sampai detik; untuk membandingkan dua render, jamnya dibuat tetap. */
const POLA_JAM = /Sekarang \d\d:\d\d:\d\d/;
const tanpaJam = (teks) => {
  assert.match(teks, POLA_JAM);
  return teks.replace(POLA_JAM, 'Sekarang --:--:--');
};
/** Titik sekolah atau jam kerja belum diisi admin, dibuka sesudah pukul batas. */
const BELUM_LENGKAP = { ...LEWAT_BUKAN_TK, pengaturan_lengkap: false };
const BELUM_LENGKAP_TANPA_JAM = { ...BELUM_LENGKAP, jam_masuk: null, jam_pulang: null };

describe('Presensi Hari Ini', () => {
  it('sebelum batas: Masuk aktif tanpa pesan batas', () => {
    const pohon = layarHariIni(SEBELUM_BATAS).layar.render();
    assert.equal(tombol(pohon).props.disabled, false);
    assert.doesNotMatch(rata(pohon), /sudah lewat|Tanpa keterangan/);
  });

  it('Tanpa Keterangan: judul diganti, pukul batas disebut, Masuk mati, tanpa teks "dibuka pukul"', () => {
    const pohon = layarHariIni(TANPA_KET).layar.render();
    const teks = rata(pohon);
    assert.match(teks, /Tanpa keterangan/);
    assert.doesNotMatch(teks, /Belum presensi/);
    assert.match(teks, /Batas presensi masuk pukul 19\.00 sudah lewat\./);
    assert.doesNotMatch(teks, /dibuka/);
    assert.equal(tombol(pohon).props.disabled, true);
  });

  it('lewat batas tetapi bukan Tanpa Keterangan: pesan tampil, label tetap Belum presensi', () => {
    const pohon = layarHariIni(LEWAT_BUKAN_TK).layar.render();
    assert.match(rata(pohon), /Belum presensi masuk.*Batas presensi masuk pukul 19\.00 sudah lewat\./);
    assert.doesNotMatch(rata(pohon), /Tanpa keterangan/);
    assert.equal(tombol(pohon).props.disabled, true);
  });

  it('pengaturan belum lengkap didahulukan dari lewat batas, tanpa pesan yang bertentangan', () => {
    for (const data of [BELUM_LENGKAP, BELUM_LENGKAP_TANPA_JAM]) {
      const pohon = layarHariIni(data).layar.render();
      assert.match(rata(pohon), /Presensi belum dapat digunakan\. Hubungi admin sekolah\./);
      assert.doesNotMatch(rata(pohon), /sudah lewat|dibuka/);
      assert.equal(tombol(pohon).props.disabled, true);
      assert.equal(m.aturan.aturanMasuk(data).tungguMs, null);
      for (const kartu of [m.kartuDasbor.default, m.kartuGuru.default]) {
        const teks = rata(layarDari(kartu, { presensi: presensi(data), onRiwayat: () => {} }));
        assert.match(teks, /Presensi belum dapat digunakan\. Hubungi admin sekolah\./);
        assert.doesNotMatch(teks, /sudah lewat|Jam kerja belum diatur/);
      }
    }
  });

  it('chip status hari ini ikut memakai Tanpa keterangan bila server mengirim status', () => {
    const pohon = layarHariIni({ ...TANPA_KET, status: 'BELUM_PRESENSI' }).layar.render();
    assert.equal(rata(cariNama(pohon, 'ChipStatusPresensi')), 'Tanpa keterangan');
  });

  it('lewat_batas saat sudah masuk, izin, sakit, selesai, atau libur tidak menampilkan apa pun', () => {
    for (const keadaan of ['SUDAH_MASUK', 'IZIN', 'SAKIT', 'SELESAI', 'LIBUR']) {
      const data = { ...LEWAT_BUKAN_TK, keadaan };
      assert.doesNotMatch(rata(layarHariIni(data).layar.render()), /sudah lewat/, keadaan);
      assert.doesNotMatch(JSON.stringify(m.guru.isiHariIni(data, 'Asia/Jakarta')), /Batas presensi/, keadaan);
    }
  });

  it('Tidak presensi pulang: penanda di samping Hadir dan tombol Pulang tetap aktif', () => {
    const pohon = layarHariIni(TANPA_PULANG).layar.render();
    assert.match(rata(pohon), /Hadir.*Tidak presensi pulang/);
    assert.equal(rata(tombol(pohon)), 'Pulang');
    assert.equal(tombol(pohon).props.disabled, false);
  });

  it('lewat batas tidak menjadwalkan pemuatan ulang, juga bila jam buka tampak belum tiba', () => {
    assert.equal(m.aturan.aturanMasuk(TANPA_KET).tungguMs, null);
    assert.equal(m.aturan.aturanMasuk({ ...TANPA_KET, masuk_dibuka_pukul: '21:00' }).tungguMs, null);
    assert.equal(m.aturan.catatanMasuk({ ...TANPA_KET, masuk_dibuka_pukul: '21:00' }), 'Batas presensi masuk pukul 19.00 sudah lewat.');
  });

  it('409 LEWAT_BATAS_PRESENSI: msg server, hari ini dimuat ulang, tanpa ajakan coba lagi', async () => {
    let kiriman = 0;
    const galat = Object.assign(new Error('http'), { response: { status: 409, data: TOLAK } });
    const { layar, qc } = layarHariIni(SEBELUM_BATAS, { post: async () => { kiriman += 1; throw galat; } });
    qc.setQueryData(['presensi-pegawai', 7, 'hari-ini'], SEBELUM_BATAS);
    await tombol(layar.render()).props.onClick();
    const teks = rata(layar.render());
    assert.ok(teks.includes(TOLAK.msg));
    assert.doesNotMatch(teks, /[Cc]oba lagi/);
    assert.equal(kiriman, 1);
    assert.equal(qc.getQueryState(['presensi-pegawai', 7, 'hari-ini']).isInvalidated, true);
  });

  it('409 LEWAT_BATAS_PRESENSI: riwayat bulan itu ikut ditandai usang, penolakan lain tidak', async () => {
    const riwayat = ['presensi-pegawai', 7, 'riwayat', '2026-12'];
    for (const [data, usang] of [[TOLAK, true], [{ msg: 'x', kode: 'DI_LUAR_RADIUS' }, false]]) {
      const galat = Object.assign(new Error('http'), { response: { status: 409, data } });
      const { layar, qc } = layarHariIni(SEBELUM_BATAS, { post: async () => { throw galat; } });
      qc.setQueryData(riwayat, {});
      await tombol(layar.render()).props.onClick();
      assert.equal(qc.getQueryState(riwayat).isInvalidated, usang, data.kode);
    }
  });

  it('409 LEWAT_BATAS_PRESENSI tanpa msg tetap tidak mengajak mencoba lagi', () => {
    const galat = { response: { status: 409, data: { kode: 'LEWAT_BATAS_PRESENSI' } } };
    assert.doesNotMatch(m.alur.teksGalatPresensi(galat, m.api.bacaGalat(galat), false), /[Cc]oba lagi/);
  });
});

const tag = (pohon) => cariSemua(pohon, (_el, n) => n === 'TagGuru' || n === 'TagStatus')
  .flatMap((el) => (el.props.tag ? [el.props.tag, el.props.penanda] : [el.props])).filter(Boolean).map((t) => t.teks);
const presensi = (data) => ({
  data, zona: 'Asia/Jakarta', fase: null, hasil: null, tanpaLokasi: null, sisaDetik: 0, terkunci: false, tekan: () => {},
  hariIni: { isPending: false, isError: false }, riwayat: { isPending: true },
});

describe('dasbor dan halaman Presensi guru', () => {
  const kartu = () => [
    ['dasbor', (data) => layarDari(m.kartuDasbor.default, { presensi: presensi(data), onRiwayat: () => {} })],
    ['halaman Presensi', (data) => layarDari(m.kartuGuru.default, { presensi: presensi(data) })],
  ];

  it('Tanpa Keterangan: tag diganti, tombol mati, pesan batas tanpa "dibuka pukul"', () => {
    for (const [nama, render] of kartu()) {
      const pohon = render(TANPA_KET);
      assert.deepEqual(tag(pohon), ['Tanpa keterangan'], nama);
      const t = cariSemua(pohon, (el, n) => n === 'button' && el.props.onClick)[0];
      assert.equal(t.props.disabled, true, nama);
      const catatan = cariSemua(pohon, (el, n) => n === 'p').map(rata).join(' ');
      assert.match(catatan, /Batas presensi masuk pukul 19\.00 sudah lewat\./, nama);
      assert.doesNotMatch(catatan, /dibuka/, nama);
    }
  });

  it('Tidak presensi pulang: dua tag dan tombol Presensi pulang tetap aktif', () => {
    for (const [nama, render] of kartu()) {
      const pohon = render(TANPA_PULANG);
      assert.deepEqual(tag(pohon), ['Hadir', 'Tidak presensi pulang'], nama);
      const t = cariSemua(pohon, (el, n) => n === 'button' && el.props.onClick)[0];
      assert.equal(t.props.disabled, false, nama);
    }
  });

  it('kalender dan rincian hari memakai Tanpa keterangan; hitungan Belum presensi tidak berubah', () => {
    const daftar = [...DAFTAR_RIWAYAT, baris({ ...HADIR, tanggal: '2026-12-22', tanpa_pulang: true })];
    const arg = ['2026-12', daftar, '2026-12-23', 'Asia/Jakarta', '2026-12-17'];
    const k = m.dasbor.kalenderPresensi(...arg);
    const label = (tanggal) => k.sel.find((s) => s.tanggal === tanggal).label;
    assert.match(label('2026-12-21'), /Tanpa keterangan$/);
    assert.match(label('2026-12-19'), /Belum presensi$/);
    assert.match(label('2026-12-22'), /Hadir, masuk 07\.00\. Tidak presensi pulang$/);
    assert.deepEqual(k.ringkas, m.dasbor.kalenderPresensi('2026-12', lama(daftar), ...arg.slice(2)).ringkas);
    const rinci = (tanggal) => m.guru.rincianHari(tanggal, daftar.find((b) => b.tanggal === tanggal), {
      zona: 'Asia/Jakarta', hariIni: '2026-12-23', jabatan: 'kepala sekolah',
    });
    assert.equal(rinci('2026-12-17').tag.teks, 'Tanpa keterangan');
    assert.equal(rinci('2026-12-19').tag.teks, 'Belum presensi');
    const layar = layarDari(m.riwayatGuru.IsiRiwayat, {
      bulan: '2026-12', daftar, presensiMulai: '2026-12-17', hariIni: '2026-12-22', zona: 'Asia/Jakarta', dipilih: '2026-12-22',
      onPilih: () => {}, jabatan: 'kepala sekolah',
    });
    assert.match(rata(layar), /Tidak presensi pulang/);
  });
});

describe('409 LEWAT_BATAS_PRESENSI di dasbor dan halaman Presensi guru', () => {
  it('msg server tampil di kedua kartu, satu kiriman, hari ini dimuat ulang', async () => {
    let kiriman = 0;
    const galat = Object.assign(new Error('http'), { response: { status: 409, data: TOLAK } });
    const qc = new QueryClient();
    klienDibuat.push(qc);
    qc.setQueryData(['presensi-pegawai', 7, 'hari-ini'], SEBELUM_BATAS);
    globalThis.__klien = { post: async () => { kiriman += 1; throw galat; } };
    globalThis.__uji.queryClient = qc;
    globalThis.__uji.useQuery = hasilKueri(SEBELUM_BATAS);
    let kait;
    const Uji = () => { kait = m.usePresensi.default('Asia/Jakarta'); return null; };
    const layar = renderDangkal(Uji, {});
    dibongkar.push(layar.bongkar);
    layar.render();
    await kait.tekan('MASUK');
    layar.render();
    assert.deepEqual(kait.hasil, { jenis: 'galat', teks: TOLAK.msg });
    assert.equal(kiriman, 1);
    assert.equal(qc.getQueryState(['presensi-pegawai', 7, 'hari-ini']).isInvalidated, true);
    for (const kartu of [m.kartuDasbor.default, m.kartuGuru.default]) {
      const teks = rata(layarDari(kartu, { presensi: kait, onRiwayat: () => {} }));
      assert.ok(teks.includes(TOLAK.msg));
      assert.doesNotMatch(teks, /[Cc]oba lagi/);
    }
  });

  it('riwayat yang sedang tampil dimuat ulang tepat sekali, bulan lain tidak disentuh', async () => {
    const galat = Object.assign(new Error('http'), { response: { status: 409, data: TOLAK } });
    const qc = new QueryClient();
    klienDibuat.push(qc);
    const bulanIni = ['presensi-pegawai', 7, 'riwayat', '2026-12'];
    const bulanLalu = ['presensi-pegawai', 7, 'riwayat', '2026-11'];
    qc.setQueryData(bulanLalu, {});
    let muat = 0;
    const amati = new QueryObserver(qc, { queryKey: bulanIni, queryFn: async () => { muat += 1; return { muat }; }, staleTime: 120_000 });
    const lepas = amati.subscribe(() => {});
    dibongkar.push(lepas);
    await new Promise((r) => { setTimeout(r, 0); });
    assert.equal(muat, 1);
    globalThis.__klien = { post: async () => { throw galat; } };
    globalThis.__uji.queryClient = qc;
    globalThis.__uji.useQuery = hasilKueri(SEBELUM_BATAS);
    let kait;
    const Uji = () => { kait = m.usePresensi.default('Asia/Jakarta'); return null; };
    const layar = renderDangkal(Uji, {});
    dibongkar.push(layar.bongkar);
    layar.render();
    await kait.tekan('MASUK');
    await new Promise((r) => { setTimeout(r, 0); });
    assert.equal(muat, 2);
    assert.equal(qc.getQueryState(bulanLalu).isInvalidated, false);
  });
});

describe('riwayat sendiri (pegawai bukan guru)', () => {
  it('tiap baris memakai label yang benar dan penanda pulang', () => {
    const daftar = [...DAFTAR_RIWAYAT, baris({ ...HADIR, tanggal: '2026-12-22', status: 'TERLAMBAT', tanpa_pulang: true })];
    const pohon = layarDari(m.daftarRiwayat.default, { daftar, zona: 'Asia/Jakarta' });
    const label = cariSemua(pohon, (el) => el.props.component === 'li').map((li) => rata(cariNama(li, 'ChipStatusPresensi')));
    assert.deepEqual(label, [
      'Tanpa keterangan', 'Tanpa keterangan', 'Belum presensi', 'Libur', 'Tanpa keterangan', 'TerlambatTidak presensi pulang',
    ]);
  });
});

// ---------------------------------------------------------------------------------------------
// Kepala sekolah
// ---------------------------------------------------------------------------------------------

const layarRingkasanPegawai = (rekap) => {
  const qc = new QueryClient();
  klienDibuat.push(qc);
  globalThis.__uji.queryClient = qc;
  const pohon = layarDari(m.kepala.default, {}, hasilKueri(rekap));
  return rata(cariNama(pohon, 'RingkasanPegawai'));
};
const layarTabel = (daftar) => rata(layarDari(m.tabel.default, { daftar, zona: 'Asia/Jakarta', onKoreksi: () => {} }));
const layarPetak = (daftar) => rata(layarDari(m.petak.default, { daftar, onBuka: () => {} }));
const layarPerhatian = (daftar, terlambat) => rata(layarDari(m.perhatian.default, {
  userId: 7, daftar, tanggal: '2026-12-21', hariIni: '2026-12-21', onBuka: () => {},
}, hasilKueri(terlambat)));
const layarRiwayatPegawai = (daftar) => {
  const pohon = layarDari(m.riwayatPegawai.default, {
    buka: true, userId: 7, pegawai: { pegawai_id: 111158, nama: 'Guru Contoh Kosong' }, zona: 'Asia/Jakarta', onTutup: () => {}, onKoreksi: () => {},
  }, hasilKueri({ daftar, zona: 'Asia/Jakarta', presensi_mulai: '2026-12-17' }));
  return { ringkas: rata(cariNama(pohon, 'Ringkas')), rincian: rata(cariNama(pohon, 'RincianHarian')) };
};

describe('rekap, riwayat pegawai, dan perlu perhatian', () => {
  it('ringkasan: keterangan kecil tanpa mengubah angka', () => {
    const teks = layarRingkasanPegawai(REKAP);
    assert.match(teks, /Pegawai hadir1 dari 2/);
    assert.match(teks, /50% hadir, 0 di antaranya terlambat, 1 tidak presensi pulang/);
    assert.match(teks, /Belum presensi1 termasuk 1 tanpa keterangan/);
  });

  it('tabel, petak, dan unduhan memakai label serta penanda', () => {
    assert.match(layarTabel(REKAP.daftar), /Guru Contoh Kosong.*Tanpa keterangan.*Guru Contoh Masuk.*Hadir.*Tidak presensi pulang/);
    const petak = layarPetak(REKAP.daftar);
    assert.match(petak, /\[Guru Contoh Kosong: Tanpa keterangan\]/);
    assert.match(petak, /\[Guru Contoh Masuk: Hadir\. Tidak presensi pulang\]/);
    const csv = m.pegawai.csvPegawai(REKAP.daftar, '2026-12-21', 'Asia/Jakarta');
    assert.match(csv, /"Guru Contoh Kosong","Guru","Tanpa keterangan"/);
    assert.match(csv, /"Guru Contoh Masuk","Guru","Hadir \(Tidak presensi pulang\)"/);
  });

  it('saringan dan urutan tetap memakai status server', () => {
    assert.equal(m.aturan.saringRekap(REKAP.daftar, { status: 'BELUM_PRESENSI' }).length, 1);
    const urutan = (daftar) => m.pegawai.urutPegawai(daftar).map((b) => b.pegawai_id);
    assert.deepEqual(urutan(REKAP.daftar), urutan(lama(REKAP.daftar)));
  });

  it('riwayat pegawai: rincian dan petak per hari', () => {
    const { ringkas, rincian } = layarRiwayatPegawai([...DAFTAR_RIWAYAT, baris({ ...HADIR, tanggal: '2026-12-22', tanpa_pulang: true })]);
    assert.equal(rincian.match(/Tanpa keterangan/g).length, 3);
    assert.equal(rincian.match(/Belum presensi/g).length, 1);
    assert.equal(rincian.match(/Tidak presensi pulang/g).length, 1);
    assert.equal(ringkas.match(/: Tanpa keterangan\]/g).length, 3);
    assert.match(ringkas, /: Hadir\. Tidak presensi pulang\]/);
    assert.match(ringkas, /4Belum/, 'hitungan Belum tetap memuat tanpa keterangan');
  });

  it('perlu perhatian: hitungan lebih dari nol ditambahkan ke baris yang sudah tampil, tanpa baris baru', () => {
    const teks = layarPerhatian(REKAP.daftar, TERLAMBAT);
    assert.match(teks, /Tanpa keterangan, 3 kali tanpa keterangan dalam 7 hari/);
    assert.doesNotMatch(teks, /Guru Contoh Masuk|0 kali/);
    const sering = { ...TERLAMBAT, daftar: [butirTerlambat({ pegawai_id: 111157, nama: 'Guru Contoh Masuk', kali_terlambat: 3, kali_tanpa_keterangan: 1, kali_tanpa_pulang: 2 })] };
    assert.match(layarPerhatian(REKAP.daftar, sering), /Terlambat 3 kali dalam 7 hari, 1 kali tanpa keterangan, 2 kali tidak presensi pulang/);
  });

  it('Ringkasan kepala sekolah: jumlah pegawai diberi keterangan, unduhan juga, tren lewat tooltip', () => {
    const data = m.ringkasan.pegawaiHariIni(REKAP.ringkasan, REKAP);
    assert.equal(data.total, 2);
    assert.equal(data.persen, 50);
    const pohon = layarDari(m.angka.IsiPegawai, { userId: 7, tanggal: '2026-12-21', data }, hasilKueri({ titik: TITIK }));
    assert.match(rata(pohon), /1 dari 2 orang, 1 tanpa keterangan, 1 tidak presensi pulang/);
    const csv = m.ringkasan.csvRingkasan({ sekolah: 'S', tanggal: '2026-12-21', pegawai: data });
    assert.match(csv, /"Guru dan pegawai tanpa keterangan","1"/);
    assert.match(csv, /"Guru dan pegawai tidak presensi pulang","1"/);
  });

  it('garis tren pegawai menyebut hari yang punya Tanpa keterangan lewat tooltip', () => {
    const titik = [{ ...TITIK[0], tanggal: '2026-12-18', guru: blok({ wajib: 2, hadir: 2 }) }, TITIK[2]];
    const pohon = layarDari(m.angka.IsiPegawai, { userId: 7, tanggal: '2026-12-21', data: { hadir: 1, total: 2, persen: 50 } }, hasilKueri({ titik }));
    const garis = cariSemua(pohon, (el) => Array.isArray(el.props.nilai))[0];
    assert.match(rata(layarDari(m.garis.default, garis.props)), /Tanpa keterangan\. 21 Des: 1/);
  });

  it('sesudah koreksi, rekap, riwayat pegawai, dan daftar terlambat ditandai usang', () => {
    const qc = new QueryClient();
    klienDibuat.push(qc);
    const kunci = [m.api.kunciRekap(7, '2026-12-21'), m.api.kunciRiwayatPegawai(7, 111158, '2026-12-17', '2026-12-21'), m.api.kunciTerlambat(7, 14)];
    kunci.forEach((k) => qc.setQueryData(k, {}));
    let opsi;
    globalThis.__uji.queryClient = qc;
    globalThis.__uji.useMutation = (o) => { opsi = o; return { mutate: () => {}, isPending: false }; };
    layarDari(m.koreksi.default, { buka: true, pegawaiId: 111158, zona: 'Asia/Jakarta', onTutup: () => {}, onBerhasil: () => {} });
    opsi.onSuccess({});
    kunci.forEach((k) => assert.equal(qc.getQueryState(k).isInvalidated, true, k[2]));
  });
});

// ---------------------------------------------------------------------------------------------
// Backend lama dan nilai yang tidak dikenal
// ---------------------------------------------------------------------------------------------

describe('backend lama: perilaku dan teks seperti sebelumnya', () => {
  it('hari ini tanpa kunci baru', () => {
    const pohon = layarHariIni(lama(TANPA_KET)).layar.render();
    assert.match(rata(pohon), /Belum presensi masukPresensi masuk belum dibuka\./);
    assert.equal(tombol(pohon).props.disabled, true);
    assert.equal(m.dasbor.tagPresensi(lama(TANPA_KET)).teks, 'Belum presensi');
    assert.doesNotMatch(rata(layarHariIni(lama(TANPA_PULANG)).layar.render()), /Tidak presensi pulang/);
  });

  it('rekap, riwayat, dan perlu perhatian tanpa kunci baru', () => {
    const rekap = lama(REKAP);
    const semua = [
      layarRingkasanPegawai(rekap), layarTabel(rekap.daftar), layarPetak(rekap.daftar),
      layarPerhatian(rekap.daftar, lama(TERLAMBAT)), ...Object.values(layarRiwayatPegawai(lama(DAFTAR_RIWAYAT))),
      m.pegawai.csvPegawai(rekap.daftar, '2026-12-21', 'Asia/Jakarta'),
    ].join(' ');
    assert.doesNotMatch(semua, /Tanpa keterangan|tanpa keterangan|presensi pulang|kali/);
    assert.match(semua, /Belum presensi/);
    assert.deepEqual(Object.keys(m.ringkasan.pegawaiHariIni(rekap.ringkasan, rekap)), ['hadir', 'total', 'persen']);
  });

  it('nilai selain true atau bilangan bulat positif dianggap tidak ada', () => {
    const acuan = {
      ringkasan: layarRingkasanPegawai(lama(REKAP)),
      tabel: layarTabel(lama(REKAP.daftar)),
      perhatian: layarPerhatian(lama(REKAP.daftar), lama(TERLAMBAT)),
      hariIni: tanpaJam(rata(layarHariIni(lama({ ...SEBELUM_BATAS })).layar.render())),
    };
    for (const nilai of RUSAK) {
      const nama = String(nilai);
      const rekap = {
        ...REKAP,
        ringkasan: { ...REKAP.ringkasan, TANPA_KETERANGAN: typeof nilai === 'number' && nilai === 1 ? 0 : nilai },
        tanpa_pulang_jumlah: nilai === 1 ? 0 : nilai,
        daftar: REKAP.daftar.map((b) => ({ ...b, tanpa_keterangan: nilai, tanpa_pulang: nilai })),
      };
      const terlambat = {
        ...TERLAMBAT,
        daftar: TERLAMBAT.daftar.map((p) => ({ ...p, kali_tanpa_keterangan: nilai === 1 ? 0 : nilai, kali_tanpa_pulang: nilai === 1 ? 0 : nilai })),
      };
      const data = { ...SEBELUM_BATAS, lewat_batas: nilai, tanpa_keterangan: nilai, tanpa_pulang: nilai, batas_presensi_pukul: nilai };
      const hasil = {
        ringkasan: layarRingkasanPegawai(rekap),
        tabel: layarTabel(rekap.daftar),
        perhatian: layarPerhatian(rekap.daftar, terlambat),
        hariIni: tanpaJam(rata(layarHariIni(data).layar.render())),
      };
      assert.deepEqual(hasil, acuan, nama);
      const pegawai = m.ringkasan.pegawaiHariIni(rekap.ringkasan, rekap);
      assert.deepEqual(Object.keys(pegawai), ['hadir', 'total', 'persen'], nama);
      const rusak = nilai === 1 ? 0 : nilai;
      const titik = TITIK.map((t) => ({ ...t, guru: { ...t.guru, tanpa_keterangan: rusak }, staf: { ...t.staf, tanpa_keterangan: rusak } }));
      assert.equal(m.k1.keteranganTrenTanpa(titik, '2026-12-21'), null, nama);
      tanpaSisa(Object.values(hasil).join(' '));
    }
  });

  it('batas_presensi_pukul tidak terbaca: pesan tanpa pukul', () => {
    for (const pukul of [undefined, null, '', 'x']) {
      assert.equal(m.aturan.catatanMasuk({ ...TANPA_KET, batas_presensi_pukul: pukul }), 'Batas presensi masuk sudah lewat.');
    }
  });
});
