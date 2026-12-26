// Logika murni halaman Salin nilai SAS admin sekolah (tanpa React), supaya bisa diuji dengan node:test.
// Kontrak backend /api/v1/admin-sekolah/lad-salin-sas: galat selalu `{ msg, kode }`.

export const URL_SALIN_SAS = '/api/v1/admin-sekolah/lad-salin-sas';
export const urlSetujui = (id) => `${URL_SALIN_SAS}/${id}/setujui`;
export const urlTolak = (id) => `${URL_SALIN_SAS}/${id}/tolak`;

export const KUNCI_SALIN_SAS = 'salinSasAdmin';
export const PILIHAN_BARIS = [10, 20, 50];
export const ALASAN_MAKS = 200;

export const SARINGAN = Object.freeze([
  { nilai: 'MENUNGGU', label: 'Menunggu' },
  { nilai: 'DISETUJUI', label: 'Disetujui' },
  { nilai: 'DITOLAK', label: 'Ditolak' },
  { nilai: 'SEMUA', label: 'Semua' },
]);

const META_STATUS = {
  MENUNGGU: { label: 'Menunggu', bg: '#F48C06', color: '#fff' },
  DISETUJUI: { label: 'Disetujui', bg: '#34C759', color: '#fff' },
  DITOLAK: { label: 'Ditolak', bg: '#E0E0E0', color: '#424242' },
};

export const metaStatus = (status) => META_STATUS[status] || { label: status || '-', bg: '#E0E0E0', color: '#424242' };

/** `SEMUA` berarti tanpa parameter status. */
export const paramsDaftar = ({ status, page, rowsPerPage }) => ({
  ...(status === 'SEMUA' ? {} : { status }),
  page: page + 1,
  limit: rowsPerPage,
});

/** Satu panggilan per halaman; semua nama sudah berupa teks dari server. */
export const ambilDaftar = async (http, { status, page, rowsPerPage }, signal) => {
  const res = await http.get(URL_SALIN_SAS, { params: paramsDaftar({ status, page, rowsPerPage }), signal });
  const meta = res.data?.meta ?? {};
  return {
    status,
    list: Array.isArray(res.data?.data) ? res.data.data : [],
    total: meta.total ?? 0,
    menunggu: meta.menunggu ?? 0,
  };
};

export const badanTolak = (alasan) => {
  const isi = String(alasan ?? '').trim();
  return isi ? { alasan: isi } : {};
};

const KETERANGAN_HASIL = [
  ['disalin', 'disalin'],
  ['sudah_terisi', 'sudah terisi'],
  ['tanpa_pasangan', 'tanpa murid pasangan'],
  // Nilai kelas lama yang berasal dari penilaian aplikasi memang tidak ikut disalin; nol tidak perlu disebut.
  ['dari_aplikasi', 'nilai dari penilaian aplikasi di kelas lama tidak disalin', { sembunyiNol: true }],
];

/** Ringkasan `hasil` penyalinan; angka yang tidak dikirim server tidak ditampilkan. */
export const teksHasil = (hasil) => KETERANGAN_HASIL
  .filter(([kunci, , opsi]) => Number.isFinite(hasil?.[kunci]) && !(opsi?.sembunyiNol && hasil[kunci] === 0))
  .map(([kunci, label]) => `${hasil[kunci]} ${label}`)
  .join(', ');

/** Pesan sesudah setujui; jumlahnya dari jawaban server, bukan jumlah saat diminta. */
export const pesanDisetujui = (hasil) => (Number.isFinite(hasil?.disalin)
  ? `Permintaan disetujui, ${hasil.disalin} nilai SAS disalin.`
  : 'Permintaan disetujui.');

const PESAN_SESI = 'Sesi berakhir. Masuk kembali, lalu coba lagi.';
const PESAN_LAJU = 'Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.';
export const PESAN_AKSES =
  'Halaman ini hanya untuk admin sekolah yang fitur LAD-nya aktif. Hubungi pengelola Absenin Aja bila fitur LAD seharusnya aktif.';
export const PESAN_BELUM_TERSEDIA = 'Persetujuan salin nilai SAS belum tersedia di server yang sedang dipakai.';
export const PESAN_JAWABAN_HILANG =
  'Jawaban server tidak diterima, jadi keputusan mungkin sudah atau belum tersimpan. Daftar dimuat ulang, periksa statusnya sebelum mencoba lagi.';

// 404 tanpa `kode` berarti rutenya belum ada di server.
const tanpaRute = (error) => error?.response?.status === 404 && !error.response.data?.kode;

/** Galat memuat daftar. `keterangan`: bukan kegagalan, cukup dijelaskan tanpa tombol ulang. */
export const uraiGalatDaftar = (error) => {
  const status = error?.response?.status;
  if (status === 403) return { pesan: PESAN_AKSES, keterangan: true };
  if (tanpaRute(error)) return { pesan: PESAN_BELUM_TERSEDIA, keterangan: true };
  if (status === 401) return { pesan: PESAN_SESI, keterangan: true };
  if (status === 422) return { pesan: 'Saringan atau halaman tidak diterima server.', keterangan: false };
  if (status === 429) return { pesan: PESAN_LAJU, keterangan: false };
  if (!status) return { pesan: 'Sambungan terputus. Periksa jaringan, lalu coba lagi.', keterangan: false };
  return { pesan: 'Daftar permintaan belum bisa dimuat. Coba lagi beberapa saat lagi.', keterangan: false };
};

const PESAN_USANG = Object.freeze({
  PERMINTAAN_TIDAK_DITEMUKAN: 'Permintaan tidak ditemukan. Daftar dimuat ulang.',
  PERMINTAAN_SUDAH_DIPUTUS: 'Permintaan ini sudah diputuskan. Daftar dimuat ulang.',
  // 404 saat setujui: permintaannya masih ada dan tetap menunggu, hanya sumber nilainya yang tidak bisa dipakai.
  KELAS_SUMBER_TIDAK_DITEMUKAN:
    'Nilai tidak bisa disalin karena kelas guru lama sudah dihapus atau sudah tersambung lagi ke guru lama. Tolak permintaan ini.',
  KELAS_TUJUAN_TIDAK_BERLAKU: 'Kelas tujuan tidak berlaku lagi, jadi keputusan tidak diproses. Daftar dimuat ulang.',
  SAS_SUDAH_DITAUTKAN:
    'Kelas tujuan sudah menautkan nilai SAS dari aplikasi, jadi nilai tidak disalin. Permintaan ini bisa ditolak.',
});

/** Detik dari tajuk `Retry-After`; 0 bila tidak ada atau bukan angka. */
export const tungguDetik = (error) => {
  const nilai = Number(error?.response?.headers?.['retry-after']);
  return Number.isFinite(nilai) && nilai > 0 ? Math.ceil(nilai) : 0;
};

/**
 * Galat setujui atau tolak. `tutup`: dialog ditutup dan pesan pindah ke halaman. `muatUlang`: daftar mungkin usang.
 * @returns {{ pesan: string, tutup: boolean, muatUlang: boolean, tunggu: number }}
 */
export const uraiGalatKeputusan = (error) => {
  const status = error?.response?.status;
  const kode = error?.response?.data?.kode;
  const hasil = (pesan, { tutup = false, muatUlang = false, tunggu = 0 } = {}) => ({ pesan, tutup, muatUlang, tunggu });
  const usang = (pesan) => hasil(pesan, { tutup: true, muatUlang: true });

  if (kode === 'SAMBUNGAN_SIBUK') {
    return hasil('Kelas sedang diproses sambungan lain. Belum ada yang berubah, coba lagi.', { tunggu: tungguDetik(error) });
  }
  if (PESAN_USANG[kode]) return usang(PESAN_USANG[kode]);
  if (tanpaRute(error)) return usang(PESAN_BELUM_TERSEDIA);
  if (status === 404 || status === 409) return usang('Keadaan permintaan sudah berubah. Daftar dimuat ulang.');
  if (status === 403) return usang(PESAN_AKSES);
  if (status === 422) return hasil('Isian tidak diterima server. Alasan penolakan paling banyak 200 huruf.');
  if (status === 429) return hasil(PESAN_LAJU, { tunggu: tungguDetik(error) });
  if (status === 401) return hasil(PESAN_SESI);
  // Tanpa jawaban atau 5xx: tidak diulang otomatis; status sebenarnya dibaca dari daftar.
  if (!status || status >= 500) return usang(PESAN_JAWABAN_HILANG);
  return hasil('Keputusan belum bisa diproses.', { muatUlang: true });
};
