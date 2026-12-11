/**
 * Normalisasi dan pencocokan nama untuk konfirmasi hapus ("ketik nama"). Fungsi murni.
 * Identik dengan server (`src/penghapusan/nama.js`). Ini pelindung salah klik, bukan kontrol keamanan.
 */

// Lebar nol (ZWSP, ZWNJ, ZWJ, word joiner, BOM) dan soft hyphen: tidak terlihat saat disalin dari layar.
const TAK_TERLIHAT = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;
const KONTROL = /\p{Cc}/gu;

/** @returns {string} nama ternormalisasi; '' bila bukan teks */
export function normalisasiNama(teks) {
  if (typeof teks !== 'string') return '';
  return teks
    .normalize('NFKC')
    .replace(TAK_TERLIHAT, '')
    .replace(/\s+/gu, ' ') // spasi dan pemisah baris dulu, supaya tab dan baris baru tidak hilang sebagai kontrol
    .replace(KONTROL, '')
    .replace(/\s+/gu, ' ')
    .trim()
    .toLocaleLowerCase('id-ID');
}

/** Cocok hanya bila kedua sisi teks, tidak kosong setelah normalisasi, dan sama persis. */
export function cocokNama(masukan, nama) {
  const a = normalisasiNama(masukan);
  return a !== '' && a === normalisasiNama(nama);
}
