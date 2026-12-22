// Gaya yang dipakai beberapa bagian kerangka admin.
import { DURASI_CEPAT_MS, MEDIA } from '../../theme/admin/token.js';
import { alamatBerkasDemo } from '../../utils/alamatDemo.js';

export const transisiCepat = `background-color ${DURASI_CEPAT_MS}ms ease, border-color ${DURASI_CEPAT_MS}ms ease, color ${DURASI_CEPAT_MS}ms ease, box-shadow ${DURASI_CEPAT_MS}ms ease`;

/** Hal 13: "kurangi gerak" mematikan semua transisi di bagian ini. */
export const tanpaGerak = {
  [`@media ${MEDIA.kurangiGerak}`]: { '&, & *': { transition: 'none !important', animation: 'none !important' } },
};

export const fokusTerlihat = (warna) => ({ outline: `2px solid ${warna.fokus}`, outlineOffset: 2 });

export const inisial = (nama) => (
  String(nama ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map((kata) => kata[0]).join('').toUpperCase() || '?'
);

/** Alamat foto yang boleh dipakai: hanya http atau https yang lengkap; selain itu null. */
export const urlFoto = (nilai) => {
  if (typeof nilai !== 'string') return null;
  if (alamatBerkasDemo(nilai)) return nilai;
  try {
    return ['http:', 'https:'].includes(new URL(nilai).protocol) ? nilai : null;
  } catch {
    return null;
  }
};
