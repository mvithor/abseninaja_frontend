// Penyaringan rahasia untuk hasil rekaman demo: token, sandi, hash sandi, dan tanda tangan pada URL.
// Murni (tanpa berkas dan jaringan) supaya diuji dengan node --test.

import { Buffer } from 'node:buffer';

export const TOKEN_DIHAPUS = 'TOKEN-DIHAPUS';
export const DIHAPUS = 'DIHAPUS';

export const POLA_JWT = /eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]*/g;
export const POLA_BCRYPT = /\$2[abxy]\$\d{2}\$[./A-Za-z0-9]{10,}/g;
export const POLA_HASH_LAIN = /\$(?:argon2(?:id|i|d)|scrypt)\$[^\s"'<>]+/g;
export const POLA_KUNCI_PRIVAT = /-----BEGIN [A-Z ]*PRIVATE KEY-----(?:[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----)?/g;
export const POLA_TANDA_URL = /([?&](?:token|tanda|sig|signature|key|x-amz-[a-z-]+)=)([^&#\s"'<>]+)/gi;
/** `user:sandi@` pada alamat. */
export const POLA_USERINFO = /\b((?:https?|wss?|ftp):\/\/)[^/\s"'<>?#\\]+@/gi;
/** Tanggal atau stempel waktu UTUH; teks lain yang kebetulan diawali tanggal tidak termasuk. */
export const POLA_TANGGAL_ISO = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)?)?$/;

const KUNCI_TOKEN = /token/i;
const KUNCI_RAHASIA = /password|passwd|sandi|secret|api_?key|private_?key|cookie/i;
const KUNCI_RAHASIA_PERSIS = /^(pin|otp|pin_hash|hash)$/i;

export const kunciRahasia = (kunci) => KUNCI_RAHASIA.test(kunci) || KUNCI_RAHASIA_PERSIS.test(kunci);
export const kunciToken = (kunci) => KUNCI_TOKEN.test(kunci);

/** Bentuk sandi yang harus dicari: apa adanya dan yang sudah disandikan untuk URL. */
export const bentukRahasia = (rahasia) => [...new Set(rahasia.filter(Boolean).flatMap((r) => [r, encodeURIComponent(r)]))];

/** Membersihkan satu string: sandi yang dipakai merekam, JWT, hash sandi, kunci privat, dan tanda tangan pada URL. */
export function saringTeks(teks, { rahasia = [] } = {}) {
  let hasil = String(teks);
  for (const r of bentukRahasia(rahasia)) hasil = hasil.split(r).join(DIHAPUS);
  return hasil
    .replace(POLA_JWT, TOKEN_DIHAPUS)
    .replace(POLA_BCRYPT, DIHAPUS)
    .replace(POLA_HASH_LAIN, DIHAPUS)
    .replace(POLA_KUNCI_PRIVAT, DIHAPUS)
    .replace(POLA_USERINFO, '$1')
    .replace(POLA_TANDA_URL, (cocok, awal, nilai) => (nilai === TOKEN_DIHAPUS || nilai === DIHAPUS ? cocok : `${awal}${DIHAPUS}`));
}

/**
 * Membersihkan nilai JSON secara rekursif (mengembalikan salinan). Nilai string pada kunci token diganti TOKEN-DIHAPUS, pada
 * kunci sandi/rahasia diganti DIHAPUS. Boolean, angka, null, dan stempel tanggal (mis. `sandi_diubah_pada`) dibiarkan.
 */
export function saring(nilai, opsi = {}, kunci = '') {
  if (typeof nilai === 'string') {
    if (nilai !== '' && !POLA_TANGGAL_ISO.test(nilai)) {
      if (kunciToken(kunci)) return TOKEN_DIHAPUS;
      if (kunciRahasia(kunci)) return DIHAPUS;
    }
    return saringTeks(nilai, opsi);
  }
  if (Array.isArray(nilai)) return nilai.map((v) => saring(v, opsi, kunci));
  if (nilai && typeof nilai === 'object') {
    return Object.fromEntries(Object.entries(nilai).map(([k, v]) => [saringTeks(k, opsi), saring(v, opsi, k)]));
  }
  return nilai;
}

/** Isi (payload) JWT tanpa pemeriksaan tanda tangan; null bila bukan JWT. */
export function isiJwt(token) {
  const bagian = String(token || '').split('.');
  if (bagian.length !== 3) return null;
  try {
    const isi = JSON.parse(Buffer.from(bagian[1], 'base64url').toString('utf8'));
    return isi && typeof isi === 'object' ? isi : null;
  } catch {
    return null;
  }
}

/** Klaim untuk hasil rekaman: isi JWT tanpa exp dan iat, sudah disaring. */
export function klaimRekaman(token, opsi = {}) {
  const isi = isiJwt(token);
  if (!isi) return {};
  const klaim = { ...isi };
  delete klaim.exp;
  delete klaim.iat;
  return saring(klaim, opsi);
}
