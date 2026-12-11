// Pemulihan fokus papan ketik sesudah dialog bertumpuk (agenda lalu alasan tanggal lampau) tertutup bersamaan.
// Jebakan fokus dialog bawah mencoba memulihkan fokus ke tombol di dalam dialog atas yang sudah terlepas,
// sehingga fokus jatuh ke body; pemicu aslinya dicatat di sini lalu difokuskan ulang.

/**
 * Elemen yang layak dicatat sebagai pemicu: bukan body dan bukan elemen di dalam dialog (pemicu pertama
 * dipertahankan ketika satu dialog membuka dialog lain).
 */
export function pemicuYangDicatat(elemen) {
  if (!elemen || typeof elemen.focus !== 'function') return null;
  if (elemen.tagName === 'BODY') return null;
  if (elemen.closest?.('[role="dialog"]')) return null;
  return elemen;
}

/** Memfokuskan pemicu bila masih ada di dokumen. Mengembalikan true bila fokus dipindahkan. */
export function pulihkanFokus(elemen) {
  if (!elemen || !elemen.isConnected || typeof elemen.focus !== 'function') return false;
  elemen.focus();
  return true;
}
