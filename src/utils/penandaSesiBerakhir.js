// Penanda per tab (sessionStorage, bertahan melewati muat ulang) untuk sesi yang BARU SAJA dikeluarkan paksa (401). Alasannya:
// keluar paksa memuat ulang ke /login?expired=true. Sesudah muat ulang, tab merehidrasi apa pun yang kini ada di penyimpanan
// bersama, yang bisa saja sesi BARU milik tab lain. Halaman login hanya boleh mengosongkan sesi yang sama dengan yang
// dikeluarkan; sesi lain yang masih sah tidak disentuh. Yang disimpan hanya sidik pendek identitas, bukan token.

const KUNCI_PENANDA = 'sesi-berakhir';

/** Sidik FNV-1a 32 bit (bukan kriptografi; hanya pembeda). */
export function sidikIdentitas(identitas) {
  if (typeof identitas !== 'string') return null;
  let h = 0x811c9dc5;
  for (let i = 0; i < identitas.length; i += 1) {
    h ^= identitas.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
}

const area = () => {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
};

/** Mencatat sesi (identitas) yang dikeluarkan paksa. Tanpa identitas: penanda dihapus. */
export function catatSesiBerakhir(identitas) {
  try {
    const sidik = sidikIdentitas(identitas);
    if (sidik) area()?.setItem(KUNCI_PENANDA, sidik);
    else area()?.removeItem(KUNCI_PENANDA);
  } catch {
    // sessionStorage diblokir: halaman login memakai perilaku semula.
  }
}

/**
 * Boleh mengosongkan sesi `identitasSekarang` di halaman login `?expired`?
 *  - Tanpa penanda (kunjungan langsung ke tautan) atau tanpa sesi: ya, perilaku semula.
 *  - Dengan penanda: hanya bila sesi sekarang adalah sesi yang dikeluarkan paksa. Sesi lain (login baru di tab lain) tidak.
 */
export function bolehKosongkanSesiBerakhir(identitasSekarang) {
  try {
    const penanda = area()?.getItem(KUNCI_PENANDA) ?? null;
    if (!penanda || identitasSekarang === null) return true;
    return sidikIdentitas(identitasSekarang) === penanda;
  } catch {
    return true;
  }
}

export function hapusPenandaSesiBerakhir() {
  try {
    area()?.removeItem(KUNCI_PENANDA);
  } catch {
    // diabaikan
  }
}
