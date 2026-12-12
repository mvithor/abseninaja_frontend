// Pembekalan PKL versi dummy menyimpan rencana di localStorage (`pembekalan-pkl-plan-v1`). Fitur itu kini hanya ada
// saat pengembangan; peramban produksi yang pernah memakainya membuang sisa datanya (tidak ada pemilik akun di kunci itu).
export const KUNCI_RENCANA_PEMBEKALAN_LAMA = 'pembekalan-pkl-plan-v1';

/** Menghapus sisa rencana dummy. Penyimpanan tidak ada atau menolak (mode privat): diam, tidak melempar. */
export function bersihkanSisaPembekalan(penyimpan = globalThis.localStorage) {
  try {
    penyimpan?.removeItem?.(KUNCI_RENCANA_PEMBEKALAN_LAMA);
    return true;
  } catch {
    return false;
  }
}
