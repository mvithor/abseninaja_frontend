// Pemuat pustaka PDF (jsPDF + jspdf-autotable) sesuai permintaan. Pustaka ini berat dan hanya dibutuhkan saat pengguna menekan
// tombol ekspor PDF, jadi TIDAK BOLEH diimpor statis dari modul mana pun yang terjangkau dari src/index.jsx (halaman publik
// ikut membayarnya). Pemakai memanggil `await muatPustakaPdf()` di dalam handler tombol dan menampilkan keadaan memuat dan galat
// lewat `galatMuatPdf` / `galatBuatPdf` (alert di dalam dialog, bukan pesan halaman belakang).
// Penjaga: src/utils/bundelPublik.test.js dan src/utils/pustakaPdf.test.js.

import { adalahGalatMuatPotongan } from './telemetri/galat.js';

export const PESAN_GAGAL_MUAT_PDF = 'Pustaka PDF gagal dimuat. Periksa koneksi lalu coba lagi.';
export const PESAN_GAGAL_BUAT_PDF = 'Dokumen PDF gagal dibuat. Coba lagi; bila masih gagal, hubungi admin sekolah.';

/**
 * Galat tahap memuat pustaka. `tawarkanMuatUlang` hanya untuk galat potongan bundel (aset ber-hash rilis lama sudah dihapus
 * setelah deploy atau jaringan terputus): mengulang impor ke URL yang sama tidak memulihkan, memuat ulang halaman memulihkan.
 */
export const galatMuatPdf = (galat) => ({
  tahap: 'muat',
  pesan: PESAN_GAGAL_MUAT_PDF,
  tawarkanMuatUlang: adalahGalatMuatPotongan(galat),
});

/** Galat tahap membuat dokumen (pustaka sudah termuat). Mengulang berguna; memuat ulang halaman tidak. */
export const galatBuatPdf = () => ({ tahap: 'buat', pesan: PESAN_GAGAL_BUAT_PDF, tawarkanMuatUlang: false });

/**
 * Pabrik pemuat bermemo. Janji yang gagal DIKOSONGKAN supaya percobaan berikutnya memuat ulang, bukan mengulang galat lama.
 * `impor` diisi dua fungsi `import()` (diganti pada uji).
 */
export const buatPemuatPdf = (impor) => {
  let janji = null;
  return () => {
    if (!janji) {
      const ini = Promise.all([impor.jsPdf(), impor.autoTable()])
        .then(([modulJsPdf, modulAutoTable]) => ({
          jsPDF: modulJsPdf.jsPDF ?? modulJsPdf.default,
          autoTable: modulAutoTable.default ?? modulAutoTable.autoTable,
        }))
        .catch((galat) => {
          if (janji === ini) janji = null;
          throw galat;
        });
      janji = ini;
    }
    return janji;
  };
};

/** Memuat jsPDF dan autoTable satu kali; kegagalan muat tidak disimpan. */
export const muatPustakaPdf = buatPemuatPdf({
  jsPdf: () => import('jspdf'),
  autoTable: () => import('jspdf-autotable'),
});
