/**
 * Mengganti istilah teknis pada kalimat server (`peringatan-efek-murid.js`, `peringatan-efek-admin.js`,
 * `status-siswa-controller.js` dan `sandi.js`, d756b29) dengan bahasa admin sekolah tanpa mengubah maknanya.
 * Kalimat lain diteruskan apa adanya.
 */
const GANTI = Object.freeze([
  [/cache hak akses(nya)? belum berhasil dibersihkan/g, 'pembaruan hak akses$1 belum berhasil'],
  [/token notifikasi perangkat(nya)? belum berhasil dihapus/g, 'penghentian notifikasi ke perangkat$1 belum berhasil'],
  [/\(maksimal (\d+) byte\)/g, '(maksimal $1 karakter; huruf beraksen dan emoji dihitung lebih dari satu)'],
]);

export function bahasaLayar(teks) {
  if (typeof teks !== 'string') return teks;
  return GANTI.reduce((hasil, [pola, ganti]) => hasil.replace(pola, ganti), teks);
}
