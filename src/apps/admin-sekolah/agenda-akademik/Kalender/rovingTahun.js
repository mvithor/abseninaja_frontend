// Fungsi murni roving tabindex kartu bulan di tampilan Tahun (WAI-ARIA APG: grid tanggal). Tanpa React dan tanpa DOM.
// Tiap kartu bulan punya satu perhentian Tab untuk judul bulan dan satu untuk tanggal aktif; gerak di dalam kartu
// memakai papan ketik. Gerak tidak pernah keluar dari bulan: di tepi bulan fokus berhenti, tidak melompat ke kartu lain.
// Memakai indeks pada daftar hari bulan (bukan aritmetika tanggal), jadi Februari kabisat mengikuti `kisiTahun`.

/** Tombol yang digerakkan oleh `pindahTanggal`; tombol lain (Tab, Enter, Spasi) dibiarkan bekerja seperti biasa. */
export const KUNCI_GERAK = Object.freeze(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End']);

/** Selisih indeks per tombol panah: kiri dan kanan satu hari, atas dan bawah satu pekan (tujuh kolom). */
const LANGKAH = Object.freeze({
  ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7,
});

/**
 * Tanggal yang memegang perhentian Tab di satu kartu: pilihan terakhir pemakai (fokus atau gerak) bila masih di bulan
 * itu, kalau tidak hari ini bila di kartu itu, kalau tidak tanggal 1.
 * @param {string[]} hariBulan daftar 'YYYY-MM-DD' satu bulan, berurutan
 * @param {string} hariIni
 * @param {string|null} [pilihan]
 */
export function tanggalAktif(hariBulan, hariIni, pilihan = null) {
  if (pilihan && hariBulan.includes(pilihan)) return pilihan;
  if (hariBulan.includes(hariIni)) return hariIni;
  return hariBulan[0];
}

/**
 * Tanggal tujuan untuk satu tombol papan ketik.
 * - Panah kiri dan kanan: satu hari; panah atas dan bawah: tujuh hari; Home dan End: awal dan akhir bulan.
 * - Tujuan di luar bulan: tetap di tanggal sekarang (berhenti di tepi).
 * @returns {string|null} tanggal tujuan (bisa sama dengan `aktif`), atau null bila tombolnya bukan gerak
 */
export function pindahTanggal(hariBulan, aktif, kunci) {
  if (!KUNCI_GERAK.includes(kunci)) return null;
  const indeks = hariBulan.indexOf(aktif);
  if (indeks < 0) return hariBulan[0] ?? null;
  if (kunci === 'Home') return hariBulan[0];
  if (kunci === 'End') return hariBulan[hariBulan.length - 1];
  const tujuan = indeks + LANGKAH[kunci];
  return tujuan >= 0 && tujuan < hariBulan.length ? hariBulan[tujuan] : aktif;
}
