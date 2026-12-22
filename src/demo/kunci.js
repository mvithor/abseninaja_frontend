// Kunci permintaan: metode, jalur, dan query terurut. Dipakai untuk rekaman maupun permintaan dari layar.

const PENGHINDAR_CACHE = new Set(['_', '_t', '_ts', 'cb', 'cacheBust', 'nocache', 'timestamp']);
/** Parameter yang nilainya dihapus perekam (lihat `skrip/demo/saring.mjs`), jadi tidak bisa membedakan permintaan. */
export const PARAMETER_TANDA = /^(token|tanda|sig|signature|key|x-amz-[a-z-]+)$/i;

/** Jalur dari URL lengkap atau relatif, dipotong dari `/api/` sehingga awalan `VITE_API_URL` tidak ikut. */
export function jalurDari(url) {
  let jalur = new URL(url, 'http://demo.invalid').pathname;
  const mulai = jalur.indexOf('/api/');
  if (mulai > 0) jalur = jalur.slice(mulai);
  return jalur.replace(/\/+$/, '') || '/';
}

const banding = (a, b) => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

/** Query terurut tanpa parameter kosong dan penghindar cache; nilai tanda tangan diseragamkan. */
export function kueriTernormal(kueri) {
  const pasangan = [...new URLSearchParams(kueri || '')]
    .filter(([nama, nilai]) => nilai !== '' && !PENGHINDAR_CACHE.has(nama))
    .map(([nama, nilai]) => [nama, PARAMETER_TANDA.test(nama) ? 'DIHAPUS' : nilai]);
  pasangan.sort((a, b) => banding(a[0], b[0]) || banding(a[1], b[1]));
  return new URLSearchParams(pasangan).toString();
}

/**
 * Penanda dari header `X-Client-Features` yang membuat server menjawab lain untuk alamat yang sama (beranda orang tua:
 * semua anak, bukan hanya anak utama). Dipakai perekam dan adapter, supaya kedua jawaban itu tidak tertukar.
 */
export const fiturDari = (nilaiHeader) => /wali-pilih-anak-v\d+/.exec(String(nilaiHeader ?? ''))?.[0] ?? '';

export const buatKunci = (metode, jalur, kueri, fitur = '') => (
  `${String(metode).toUpperCase()} ${jalurDari(jalur)}?${kueriTernormal(kueri)}${fitur ? `\n${fitur}` : ''}`
);
