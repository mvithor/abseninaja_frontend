// Pemuat pustaka PDF (jsPDF + jspdf-autotable) sesuai permintaan. Pustaka ini berat dan hanya dibutuhkan saat pengguna menekan
// tombol ekspor PDF, jadi TIDAK BOLEH diimpor statis dari modul mana pun yang terjangkau dari src/index.jsx (halaman publik
// ikut membayarnya). Pemakai memanggil `await muatPustakaPdf()` di dalam handler tombol dan menampilkan keadaan memuat dan galat.
// Penjaga: src/utils/bundelPublik.test.js.

export const PESAN_GAGAL_MUAT_PDF = 'Gagal memuat pustaka PDF. Periksa sambungan internet lalu coba lagi.';

let janji = null;

/** Memuat jsPDF dan autoTable satu kali; kegagalan muat tidak di-cache supaya percobaan berikutnya memuat ulang. */
export const muatPustakaPdf = () => {
  if (!janji) {
    janji = Promise.all([import('jspdf'), import('jspdf-autotable')])
      .then(([modulJsPdf, modulAutoTable]) => ({
        jsPDF: modulJsPdf.jsPDF ?? modulJsPdf.default,
        autoTable: modulAutoTable.default ?? modulAutoTable.autoTable,
      }))
      .catch((galat) => {
        janji = null;
        throw galat;
      });
  }
  return janji;
};
