// Antrean permintaan buka kunci dari guru (K11, operasional.MD 70.3 dan 70.4). Aturan murni, tanpa impor store atau env.
import { pesanGalat, WAKA_API } from '../../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const URL_ANTREAN = `${WAKA_API}/perangkat-ajar/permintaan-buka-kunci`;
// Keputusan dari antrean wajib lewat rute ini (terikat ID permintaan), bukan rute buka kunci per dokumen.
export const urlSetujui = (id) => `${URL_ANTREAN}/${id}/setujui`;
export const urlTolak = (id) => `${URL_ANTREAN}/${id}/tolak`;

export const KUNCI_ANTREAN = 'waka-permintaan-buka-kunci';
export const CATATAN_MAKS = 1000;

// `keadaan` dan `q` diabaikan server lama.
export const paramsAntrean = ({ semesterId, page, rowsPerPage, keadaan, q }) => ({
  semester_ajaran_id: semesterId, page: page + 1, limit: rowsPerPage, ...(keadaan ? { keadaan } : {}), ...(q ? { q } : {}),
});

export const ambilAntrean = async (http, params) => {
  const res = await http.get(URL_ANTREAN, { params });
  return {
    list: Array.isArray(res.data?.data) ? res.data.data : [],
    total: res.data?.meta?.total ?? 0,
    // Hanya server yang mengenal `keadaan` yang mengirimnya; tanpa kunci ini tab "Sudah diputuskan" tidak ada.
    ...(res.data?.meta?.hitungan ? { hitungan: res.data.meta.hitungan } : {}),
  };
};

export const badanTolak = (catatan) => {
  const isi = String(catatan ?? '').trim();
  return isi ? { catatan: isi } : {};
};

/** Pencarian hanya atas baris halaman yang sudah dimuat: rute antrean tidak menerima kata kunci. */
export const cocokCari = (butir, kata) => {
  const cari = kata.trim().toLowerCase();
  if (!cari) return true;
  return [butir.guru?.nama, butir.mapel?.nama, butir.kelas?.nama, butir.jenis?.label, butir.alasan]
    .some((nilai) => String(nilai ?? '').toLowerCase().includes(cari));
};

/** 4xx pasti berulang hasilnya, jadi hanya jaringan dan 5xx yang dicoba lagi sendiri. */
export const ulangAntrean = (jumlahGagal, galat) => {
  const status = galat?.response?.status;
  return (!status || status >= 500) && jumlahGagal < 2;
};

const PESAN_BELUM_TERSEDIA = 'Persetujuan permintaan buka kunci belum tersedia di server yang sedang dipakai.';
const PESAN_SESI = 'Sesi berakhir. Masuk kembali, lalu coba lagi.';
const PESAN_AKSES = 'Akun ini tidak memiliki akses ke permintaan buka kunci.';
const PESAN_LAJU = 'Terlalu banyak permintaan. Tunggu beberapa saat, lalu coba lagi.';

// 404 tanpa `kode` berarti rutenya tidak ada (server belum memuat K11).
const tanpaRute = (error) => error?.response?.status === 404 && !error.response.data?.kode;

/** Galat memuat antrean menjadi keadaan layar. @returns {{ jenis: string, pesan: string, bisaCobaLagi: boolean }} */
export const uraiGalatAntrean = (error) => {
  const status = error?.response?.status;
  const hasil = (jenis, pesan, bisaCobaLagi = true) => ({ jenis, pesan, bisaCobaLagi });
  if (tanpaRute(error)) return hasil('belum_tersedia', PESAN_BELUM_TERSEDIA, false);
  if (status === 401) return hasil('sesi', PESAN_SESI, false);
  if (status === 403) return hasil('akses', PESAN_AKSES, false);
  if (status === 422) return hasil('isian', pesanGalat(error, 'Permintaan daftar tidak diterima server.'));
  if (status === 429) return hasil('batas_laju', PESAN_LAJU);
  if (!status) return hasil('jaringan', 'Sambungan terputus. Periksa jaringan, lalu coba lagi.');
  return hasil('lain', 'Permintaan buka kunci belum bisa dimuat. Coba lagi beberapa saat lagi.');
};

const PESAN_KONFLIK = Object.freeze({
  PERMINTAAN_TIDAK_MENUNGGU: 'Permintaan ini sudah diputuskan atau dibatalkan. Daftar dimuat ulang.',
  SEMESTER_ARSIP: 'Semester ini sudah diarsipkan, jadi kunci tidak bisa dibuka. Daftar dimuat ulang.',
  BUKA_KUNCI_TIDAK_BERLAKU:
    'Buka kunci tidak berlaku: dokumen sudah diunggah atau tenggatnya belum lewat. Daftar dimuat ulang.',
});

const PESAN_DITUTUP = Object.freeze({
  PENGAMPU_BERUBAH: 'Permintaan ditutup sistem karena pengampu penugasan sudah berganti. Daftar dimuat ulang.',
  KELAS_BERUBAH: 'Permintaan ditutup sistem karena kelas atau mata pelajaran penugasan sudah berubah. Daftar dimuat ulang.',
});

/**
 * Galat setujui atau tolak. `tutup`: dialog tidak berguna lagi dan pesan pindah ke halaman. `muatUlang`: daftar mungkin usang.
 * @returns {{ pesan: string, tutup: boolean, muatUlang: boolean }}
 */
export const uraiGalatKeputusan = (error) => {
  const status = error?.response?.status;
  const data = error?.response?.data;
  const usang = (pesan) => ({ pesan, tutup: true, muatUlang: true });
  const tetap = (pesan, muatUlang = false) => ({ pesan, tutup: false, muatUlang });

  if (status === 409) {
    if (data?.kode === 'PERMINTAAN_DITUTUP_SISTEM') {
      return usang(PESAN_DITUTUP[data.ditutup_sistem] ?? 'Permintaan ditutup sistem. Daftar dimuat ulang.');
    }
    return usang(PESAN_KONFLIK[data?.kode] ?? 'Keadaan permintaan sudah berubah. Daftar dimuat ulang.');
  }
  if (status === 404) {
    return usang(tanpaRute(error) ? PESAN_BELUM_TERSEDIA : 'Permintaan tidak ditemukan. Daftar dimuat ulang.');
  }
  if (status === 422) return tetap(pesanGalat(error, 'Isian tidak diterima server.'));
  if (status === 429) return tetap(PESAN_LAJU);
  if (status === 401) return tetap(PESAN_SESI);
  if (status === 403) return tetap(PESAN_AKSES);
  // Tanpa jawaban atau 5xx: keputusan bisa saja sudah tersimpan. Mengulang aman karena terikat ID permintaan.
  if (!status) return tetap('Sambungan terputus. Periksa jaringan, lalu periksa daftar sebelum mencoba lagi.', true);
  return tetap('Keputusan belum bisa diproses. Coba lagi beberapa saat lagi.', true);
};
