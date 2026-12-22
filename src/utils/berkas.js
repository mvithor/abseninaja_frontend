// Aturan murni berkas privat dan URL warisan (tanpa impor store/env agar dapat diuji di node:test).

import { alamatBerkasDemo } from './alamatDemo.js';

export const AWALAN_JALUR_UNDUH = '/api/v1/';
export const NAMA_BERKAS_BAWAAN = 'berkas';

export const TIPE_GAMBAR_PRATINJAU = Object.freeze([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const TIPE_PRATINJAU_AMAN = Object.freeze([
  ...TIPE_GAMBAR_PRATINJAU,
  'application/pdf',
]);

const SET_TIPE_GAMBAR_PRATINJAU = new Set(TIPE_GAMBAR_PRATINJAU);
const SET_TIPE_PRATINJAU_AMAN = new Set(TIPE_PRATINJAU_AMAN);
const MAKS_ITERASI_DEKODE = 5;
const PANJANG_MAKS_NAMA_BERKAS = 200;

const adaKarakterKendali = (teks) => {
  for (let i = 0; i < teks.length; i += 1) {
    const kode = teks.charCodeAt(i);
    if (kode <= 0x1f || (kode >= 0x7f && kode <= 0x9f)) return true;
  }
  return false;
};

const adaSpasiAtauKendali = (teks) => {
  if (adaKarakterKendali(teks)) return true;
  return /\s/.test(teks);
};

const buangKarakterKendaliDanBidi = (teks) => {
  let hasil = '';
  for (let i = 0; i < teks.length; i += 1) {
    const kode = teks.charCodeAt(i);
    const kendali = kode <= 0x1f || (kode >= 0x7f && kode <= 0x9f);
    const bidi =
      kode === 0x061c ||
      kode === 0x200e ||
      kode === 0x200f ||
      (kode >= 0x202a && kode <= 0x202e) ||
      (kode >= 0x2066 && kode <= 0x2069);
    if (!kendali && !bidi) hasil += teks[i];
  }
  return hasil;
};

const pangkasCodePoint = (teks, maks) => {
  if (maks <= 0) return '';
  const poin = Array.from(teks);
  return poin.length <= maks ? teks : poin.slice(0, maks).join('');
};

const adaPersenRusak = (teks) => {
  for (let i = 0; i < teks.length; i += 1) {
    if (teks[i] !== '%') continue;
    const dua = teks.slice(i + 1, i + 3);
    if (!/^[0-9a-fA-F]{2}$/.test(dua)) return true;
  }
  return false;
};

const adaSegmenLintasInduk = (bagianJalur) => {
  const segmen = bagianJalur.split('/');
  return segmen.some((s) => s === '..');
};

/**
 * Memastikan jalur unduhan berkas privat benar-benar relatif di bawah `/api/v1/`
 * agar header Authorization tidak pernah terkirim ke host lain atau keluar jalur.
 */
export function adalahJalurUnduhAman(jalur) {
  if (typeof jalur !== 'string' || jalur.length <= AWALAN_JALUR_UNDUH.length) {
    return false;
  }
  if (!jalur.startsWith(AWALAN_JALUR_UNDUH)) return false;
  if (adaSpasiAtauKendali(jalur)) return false;
  if (jalur.includes('\\') || jalur.includes('#')) return false;

  const indeksTanya = jalur.indexOf('?');
  const jalurMentah = indeksTanya === -1 ? jalur : jalur.slice(0, indeksTanya);
  if (jalurMentah.length <= AWALAN_JALUR_UNDUH.length) return false;
  if (jalurMentah.includes('://')) return false;
  if (adaSegmenLintasInduk(jalurMentah)) return false;

  // Periksa seluruh lapisan persen-kode agar bentuk seperti %2e%2e, %252e%252e, %5c, %0a tertolak.
  let sekarang = jalur;
  for (let langkah = 0; langkah < MAKS_ITERASI_DEKODE; langkah += 1) {
    if (adaPersenRusak(sekarang)) return false;
    let terdekode;
    try {
      terdekode = decodeURIComponent(sekarang);
    } catch {
      return false;
    }

    if (adaKarakterKendali(terdekode) || terdekode.includes('\\')) return false;

    const indeksTanyaDekode = terdekode.indexOf('?');
    const jalurDekode =
      indeksTanyaDekode === -1 ? terdekode : terdekode.slice(0, indeksTanyaDekode);
    if (adaSpasiAtauKendali(jalurDekode)) return false;
    if (!jalurDekode.startsWith(AWALAN_JALUR_UNDUH)) return false;
    if (jalurDekode.length <= AWALAN_JALUR_UNDUH.length) return false;
    if (jalurDekode.includes('://')) return false;
    if (adaSegmenLintasInduk(jalurDekode)) return false;

    if (terdekode === sekarang) break;
    sekarang = terdekode;
    if (langkah === MAKS_ITERASI_DEKODE - 1) return false;
  }

  try {
    const terurai = new URL(jalur, 'https://berkas.invalid');
    if (terurai.origin !== 'https://berkas.invalid') return false;
    if (!terurai.pathname.startsWith(AWALAN_JALUR_UNDUH)) return false;
    if (terurai.pathname.length <= AWALAN_JALUR_UNDUH.length) return false;
  } catch {
    return false;
  }

  return true;
}

/**
 * Memastikan URL warisan hanya memakai skema http atau https tanpa karakter kendali.
 */
export function adalahUrlWarisanAman(url) {
  if (typeof url !== 'string') return false;
  if (adaKarakterKendali(url)) return false;
  if (alamatBerkasDemo(url)) return true;
  const bersih = url.trim();
  if (!bersih) return false;
  try {
    const terurai = new URL(bersih);
    return (
      (terurai.protocol === 'http:' || terurai.protocol === 'https:') &&
      Boolean(terurai.hostname)
    );
  } catch {
    return false;
  }
}

/**
 * Menormalkan string MIME dengan membuang parameter (mis. `; charset=utf-8`).
 */
export function normalisasiTipeMime(tipe) {
  if (typeof tipe !== 'string') return '';
  return tipe.split(';')[0].trim().toLowerCase();
}

/**
 * Hanya JPEG, PNG, WebP, dan PDF yang boleh dipratinjau di peramban.
 * HTML, SVG, HEIC, dan dokumen Office tidak pernah dipratinjau.
 */
export function bisaDipratinjau(tipe) {
  return SET_TIPE_PRATINJAU_AMAN.has(normalisasiTipeMime(tipe));
}

/**
 * Mengembalikan jenis pratinjau: `'gambar'`, `'pdf'`, atau `null` bila hanya unduh.
 */
export function jenisPratinjau(tipe) {
  const bersih = normalisasiTipeMime(tipe);
  if (SET_TIPE_GAMBAR_PRATINJAU.has(bersih)) return 'gambar';
  if (bersih === 'application/pdf') return 'pdf';
  return null;
}

/**
 * Membersihkan nama berkas dari karakter jalur, karakter kendali, bidi, dan urutan `..`.
 */
export function bersihkanNamaBerkas(nama, bawaan = NAMA_BERKAS_BAWAAN) {
  const namaCadangan = typeof bawaan === 'string' && bawaan.trim() ? bawaan.trim() : NAMA_BERKAS_BAWAAN;
  if (typeof nama !== 'string') return namaCadangan;

  const segmen = buangKarakterKendaliDanBidi(nama)
    .split(/[/\\]+/)
    .filter((s) => s && !/^\.+$/.test(s.trim()));

  let bersih = segmen
    .join('_')
    .replace(/[:*?"<>|]+/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/\s+/g, ' ')
    .replace(/_+/g, '_')
    .trim();

  bersih = bersih.replace(/^[._\s]+/, '').replace(/[.\s]+$/, '');
  if (!bersih || /^_+$/.test(bersih)) return namaCadangan;

  if (Array.from(bersih).length > PANJANG_MAKS_NAMA_BERKAS) {
    const titikTerakhir = bersih.lastIndexOf('.');
    const ekstensi = titikTerakhir > 0 ? bersih.slice(titikTerakhir) : '';
    const panjangEkstensi = Array.from(ekstensi).length;
    const punyaEkstensi = titikTerakhir > 0 && panjangEkstensi <= 12;
    if (punyaEkstensi) {
      const batasPangkal = PANJANG_MAKS_NAMA_BERKAS - panjangEkstensi;
      const pangkal = pangkasCodePoint(bersih.slice(0, titikTerakhir), batasPangkal).replace(
        /[.\s_]+$/,
        ''
      );
      bersih = pangkal ? `${pangkal}${ekstensi}` : namaCadangan;
    } else {
      bersih = pangkasCodePoint(bersih, PANJANG_MAKS_NAMA_BERKAS).replace(/[.\s_]+$/, '');
    }
  }

  return bersih || namaCadangan;
}

/**
 * Mengikat siklus hidup Object URL untuk sebuah Blob/File.
 * Membuat URL, menyalurkannya ke `onUrl`, dan mengembalikan fungsi pembersih idempoten
 * yang mencabut URL lewat `revokeObjectURL`.
 */
export function ikatObjectUrl(blob, onUrl, urlApi = typeof URL !== 'undefined' ? URL : null) {
  if (!blob || !urlApi || typeof urlApi.createObjectURL !== 'function') {
    onUrl?.(null);
    return undefined;
  }

  const objectUrl = urlApi.createObjectURL(blob);
  onUrl?.(objectUrl);

  let sudahDicabut = false;
  return () => {
    if (sudahDicabut) return;
    sudahDicabut = true;
    if (typeof urlApi.revokeObjectURL === 'function') {
      urlApi.revokeObjectURL(objectUrl);
    }
  };
}

/**
 * Membuat Blob dengan tipe MIME terkendali.
 * Untuk pratinjau, hanya daftar putih `TIPE_PRATINJAU_AMAN` yang diterima; tipe lain ditolak (null).
 * Untuk unduhan, tipe di luar daftar putih dipaksa menjadi `application/octet-stream`.
 */
export function buatBlobAman(data, tipe, { untukPratinjau = false } = {}) {
  const tipeBersih = normalisasiTipeMime(tipe);
  if (untukPratinjau) {
    if (!bisaDipratinjau(tipeBersih)) return null;
    return new Blob([data], { type: tipeBersih });
  }
  const tipeAman = bisaDipratinjau(tipeBersih) ? tipeBersih : 'application/octet-stream';
  return new Blob([data], { type: tipeAman });
}

/**
 * Memilih sumber berkas: utamakan objek `berkas` bila ada; bila `null`/kosong,
 * gunakan `urlLama` warisan yang valid (http/https); bila keduanya kosong, kembalikan `null`.
 */
export function pilihSumberBerkas(berkas, urlLama) {
  if (berkas !== null && berkas !== undefined) {
    if (typeof berkas !== 'object' || Array.isArray(berkas)) return null;
    if (!adalahJalurUnduhAman(berkas.unduh)) return null;

    const tipe = normalisasiTipeMime(berkas.tipe);
    const ukuran =
      typeof berkas.ukuran === 'number' && Number.isFinite(berkas.ukuran) && berkas.ukuran >= 0
        ? berkas.ukuran
        : null;

    return {
      jenis: 'berkas',
      berkas,
      id: berkas.id ?? null,
      tipe,
      ukuran,
      nama: bersihkanNamaBerkas(berkas.nama),
      unduh: berkas.unduh,
      bisaPratinjau: bisaDipratinjau(tipe),
      jenisPratinjau: jenisPratinjau(tipe),
    };
  }

  if (adalahUrlWarisanAman(urlLama)) {
    return {
      jenis: 'warisan',
      url: urlLama.trim(),
    };
  }

  return null;
}

/**
 * Memformat ukuran berkas dalam byte ke teks ringkas (B, KiB, MiB).
 */
export function formatUkuranBerkas(ukuranByte) {
  if (typeof ukuranByte !== 'number' || !Number.isFinite(ukuranByte) || ukuranByte < 0) {
    return '';
  }
  if (ukuranByte < 1024) return `${Math.round(ukuranByte)} B`;
  const kib = ukuranByte / 1024;
  if (kib < 1024) {
    return `${kib >= 100 ? Math.round(kib) : Number(kib.toFixed(1))} KiB`;
  }
  const mib = kib / 1024;
  return `${mib >= 100 ? Math.round(mib) : Number(mib.toFixed(1))} MiB`;
}
