// Satu-satunya sumber status penyiapan sekolah: GET /dasbor/penyiapan. Status tidak pernah dihitung di web dari endpoint
// lain. 404 (belum terpasang) atau galat berarti panel tidak tampil.
import { ambilAtauBelumTersedia, galatBentuk } from './muat.js';
import { JUMLAH_LANGKAH } from '../aturan/penyiapan.js';

export const JALUR_PENYIAPAN = '/api/v1/admin-sekolah/dasbor/penyiapan';

/**
 * `{ selesai, langkah: Set<nomor yang selesai>, pernahAbsen? }`. Delapan langkah wajib ada; bentuk lain ditolak, bukan
 * ditebak. `pernahAbsen` hanya ada bila server mengirim `pernah_absen: true`.
 */
export function petakanPenyiapan(badan) {
  const data = badan?.data;
  if (!Array.isArray(data?.langkah)) throw galatBentuk();
  const peta = new Map(data.langkah.map((l) => [l?.n, l?.selesai]));
  const nomor = Array.from({ length: JUMLAH_LANGKAH }, (_v, i) => i + 1);
  if (!nomor.every((n) => typeof peta.get(n) === 'boolean')) throw galatBentuk();
  const langkah = new Set(nomor.filter((n) => peta.get(n)));
  return {
    selesai: data.selesai === true || langkah.size === JUMLAH_LANGKAH, langkah,
    ...(data.pernah_absen === true && { pernahAbsen: true }),
  };
}

export const ambilPenyiapan = (klien) => ambilAtauBelumTersedia(klien, JALUR_PENYIAPAN, petakanPenyiapan);
