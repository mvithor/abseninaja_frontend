import { adalahTanggalSah, jamKeHM, tanggalKeYMD } from '../../../components/forms/pemilih/formatPemilih.js';

// Jembatan antara string form ('YYYY-MM-DD' dan 'HH:mm', yang dikirim ke API dan dibaca dari API)
// dan Date milik pemilih bersama. State form dan payload tetap string seperti sebelum migrasi.
//
// Hasil ke state: Date sah -> string; null (kolom dikosongkan) -> ''; Date tidak sah (pengguna sedang
// mengetik sebagian) -> nilai lama dipertahankan, supaya state tidak menjadi '' dan pemilih tidak
// mengosongkan bagian yang sedang diketik.
export const tanggalDariPemilih = (tanggal, nilaiLama = '') => {
  if (tanggal === null || tanggal === undefined) return '';
  return adalahTanggalSah(tanggal) ? tanggalKeYMD(tanggal) : nilaiLama;
};

export const jamDariPemilih = (tanggal, nilaiLama = '') => {
  if (tanggal === null || tanggal === undefined) return '';
  return adalahTanggalSah(tanggal) ? jamKeHM(tanggal) : nilaiLama;
};
