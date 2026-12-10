import { tanggalKeYMD, ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';

// Nilai yang diterima dan dikirim ke induk tetap string 'YYYY-MM-DD' (atau ''); Date hanya ada di tepi
// pemilih. Date terakhir dari pemilih disimpan selama masih cocok dengan string induk, supaya tanggal
// yang diketik tetapi tidak sah (31/02/2026) tetap tampil bersama pesan galat bawaan pemilih, bukan
// dikosongkan begitu induk menerima ''.
export const tanggalUntukPemilih = (teks, mentah) => {
  if (mentah instanceof Date && tanggalKeYMD(mentah) === (teks || null)) return mentah;
  return ymdKeTanggal(teks ?? '');
};
