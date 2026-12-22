// Berkas di luar `/api`: yang ikut direkam (`berkasLuar`) dan berkas peraga PMB (`src/demo/berkas-peraga/`, data contoh
// menunjuk alamat yang tidak ada). Alamatnya di data diganti alamat aset situs demo, supaya gambar, tautan, dan unduhan
// tidak keluar jaringan.

import { PARAMETER_TANDA, kueriTernormal } from './kunci.js';

const MASA_BERLAKU = /^(expires?|exp|e|kedaluwarsa)$/i;
const KOMPUTER_PEREKAM = new Set(['localhost', '127.0.0.1', '[::1]']);
const ALAMAT_LENGKAP = /^https?:\/\//i;
const ASAL_PERAGA = 'demo.abseninaja.com';
const JALUR_PERAGA = /^\/berkas-peraga\/([^/]+\.pdf)$/i;

const urai = (alamat) => {
  try {
    return new URL(alamat);
  } catch {
    return null;
  }
};

/** Kunci pencocokan satu alamat. Pada alamat bertanda, tanda tangan dan masa berlakunya tidak ikut membedakan. */
export function kunciAlamat(alamat) {
  const u = ALAMAT_LENGKAP.test(alamat) ? urai(alamat) : null;
  if (!u) return null;
  const pasangan = [...u.searchParams];
  const bertanda = pasangan.some(([nama]) => PARAMETER_TANDA.test(nama));
  const tetap = bertanda ? pasangan.filter(([nama]) => !PARAMETER_TANDA.test(nama) && !MASA_BERLAKU.test(nama)) : pasangan;
  return `${u.origin}${u.pathname}?${kueriTernormal(new URLSearchParams(tetap).toString())}`;
}

/** Alamat komputer perekam yang berkasnya tidak terekam: jalur API dipertahankan, selain itu dikosongkan. */
const tanpaPerekam = (alamat) => {
  const u = urai(alamat);
  if (!u || !KOMPUTER_PEREKAM.has(u.hostname)) return alamat;
  return u.pathname.startsWith('/api/') ? `${u.pathname}${u.search}` : '';
};

/** Berkas peraga untuk satu alamat: menurut nama di alamatnya, kalau belum ada memakai `umum.pdf`. */
function peraga(alamat, alamatAset) {
  const u = urai(alamat);
  const nama = u?.hostname === ASAL_PERAGA ? JALUR_PERAGA.exec(u.pathname)?.[1] : null;
  if (!nama) return null;
  for (const berkas of [`berkas-peraga/${nama.toLowerCase()}`, 'berkas-peraga/umum.pdf']) {
    const aset = alamatAset(berkas);
    if (aset) return { berkas, tipe: 'application/pdf', nama, aset };
  }
  return null;
}

/**
 * @param {Array<{url: string, berkas: string, tipe: string}>} daftar `berkasLuar` satu peran
 * @param {(nama: string) => string|null} alamatAset alamat lengkap berkas di situs demo; nama berawalan
 *   `berkas-peraga/` menunjuk berkas peraga
 */
export function petaBerkasLuar(daftar, alamatAset) {
  const dariAsli = new Map();
  const dariAset = new Map();
  for (const { url, berkas, tipe } of daftar ?? []) {
    const kunci = kunciAlamat(url);
    const aset = kunci && alamatAset(berkas);
    if (!aset) continue;
    const entri = { berkas, tipe, aset };
    dariAsli.set(kunci, entri);
    dariAset.set(aset, entri);
  }

  // Peraga didahulukan: alamatnya tidak ada, jadi apa pun yang sempat terekam di sana bukan berkasnya.
  const untukAlamat = (alamat) => {
    const contoh = peraga(alamat, alamatAset);
    if (contoh) dariAset.set(contoh.aset, contoh);
    return contoh ?? dariAsli.get(kunciAlamat(alamat)) ?? null;
  };

  /** Salinan `nilai` dengan setiap alamat berkas diganti alamat asetnya. */
  const ganti = (nilai) => {
    if (typeof nilai === 'string') {
      // Termasuk alamat `blob:` yang dikirim balik layar lewat simpanan tiruan.
      if (!ALAMAT_LENGKAP.test(nilai)) return nilai;
      return untukAlamat(nilai)?.aset ?? tanpaPerekam(nilai);
    }
    if (Array.isArray(nilai)) return nilai.map(ganti);
    if (nilai && typeof nilai === 'object') return Object.fromEntries(Object.entries(nilai).map(([k, v]) => [k, ganti(v)]));
    return nilai;
  };

  return {
    ganti,
    /** Entri untuk permintaan berkas, dengan alamat aset maupun alamat aslinya. */
    cari: (alamat) => dariAset.get(alamat) ?? untukAlamat(alamat),
  };
}
