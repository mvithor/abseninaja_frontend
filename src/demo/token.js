// JWT tiruan tak bertanda dari klaim rekaman. Server tidak pernah menerimanya: hanya dibaca `jwtDecode` di peramban.

export const TOKEN_DIHAPUS = 'TOKEN-DIHAPUS';
/** 1 Januari 2100 UTC: jauh sesudah jam demo. */
const KEDALUWARSA = 4102444800;

const b64url = (objek) => {
  const bytes = new TextEncoder().encode(JSON.stringify(objek));
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
};

export function buatToken(klaim, peran) {
  const isi = { ...klaim, demo_peran: peran, iat: Math.floor(Date.now() / 1000), exp: KEDALUWARSA };
  return `${b64url({ alg: 'none', typ: 'JWT' })}.${b64url(isi)}.demo`;
}

/** Peran demo dari nilai header Authorization; null bila bukan token demo. */
export function peranDariHeader(nilai) {
  const bagian = typeof nilai === 'string' ? nilai.replace(/^Bearer\s+/i, '').split('.')[1] : null;
  if (!bagian) return null;
  try {
    return JSON.parse(atob(bagian.replace(/-/g, '+').replace(/_/g, '/'))).demo_peran ?? null;
  } catch {
    return null;
  }
}

/** Salinan `nilai` dengan setiap "TOKEN-DIHAPUS" diganti `token`. */
export function isiToken(nilai, token) {
  if (nilai === TOKEN_DIHAPUS) return token;
  if (Array.isArray(nilai)) return nilai.map((v) => isiToken(v, token));
  if (nilai && typeof nilai === 'object') {
    return Object.fromEntries(Object.entries(nilai).map(([k, v]) => [k, isiToken(v, token)]));
  }
  return nilai;
}
