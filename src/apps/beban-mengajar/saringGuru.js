import { normalisasiNama } from '../../utils/normalisasiNama.js';

/** Menyaring menurut nama tanpa beda huruf dan spasi; urutan server dipertahankan. */
export const saringGuru = (daftar, cari) => {
  const kata = normalisasiNama(cari);
  return kata ? daftar.filter((g) => normalisasiNama(g.nama).includes(kata)) : daftar;
};
