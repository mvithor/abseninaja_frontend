import { adalahTanggalSah, tanggalKeYMD } from '../../../components/forms/pemilih/formatPemilih.js';

// Jembatan filter tanggal riwayat transaksi: state dan permintaan ke API tetap string 'YYYY-MM-DD'
// (atau '' bila kosong); pemilih bersama memakai Date. Date sah -> string; null (dikosongkan) -> '';
// Date tidak sah (pengguna sedang mengetik sebagian) -> nilai lama dipertahankan, supaya filter tidak
// berganti ke '' dan daftar tidak dimuat ulang di tengah pengetikan.
export const tanggalFilterDariPemilih = (tanggal, nilaiLama = '') => {
  if (tanggal === null || tanggal === undefined) return '';
  return adalahTanggalSah(tanggal) ? tanggalKeYMD(tanggal) : nilaiLama;
};
