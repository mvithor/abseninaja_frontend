import { adalahTanggalSah, tanggalKeYMD, ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';
import { PENANDA_TANGGAL_TIDAK_SAH } from './tanggalSemester.js';

// Nilai yang diterima dan dikirim ke induk tetap string 'YYYY-MM-DD' (atau ''); Date hanya ada di tepi
// pemilih. Date terakhir dari pemilih disimpan selama masih cocok dengan string induk, supaya tanggal
// yang diketik tetapi tidak sah (31/02/2026) tetap tampil bersama pesan galat bawaan pemilih. Date tidak
// sah diteruskan ke induk sebagai PENANDA_TANGGAL_TIDAK_SAH (bukan ''), sehingga simpan ditahan; penanda
// itu dikenali di sini selama Date tak sah yang sama masih ditahan.
export const tanggalUntukPemilih = (teks, mentah) => {
  if (mentah instanceof Date && !adalahTanggalSah(mentah) && teks === PENANDA_TANGGAL_TIDAK_SAH) return mentah;
  if (mentah instanceof Date && tanggalKeYMD(mentah) === (teks || null)) return mentah;
  return ymdKeTanggal(teks ?? '');
};
