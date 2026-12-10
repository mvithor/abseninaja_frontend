import { adalahTanggalSah, tanggalKeYMD } from '../../../components/forms/pemilih/formatPemilih.js';

// Jembatan filter tanggal riwayat transaksi: state dan permintaan ke API tetap string 'YYYY-MM-DD'
// (atau '' bila kosong); pemilih bersama memakai Date. Date sah -> string; null -> '' (Backspace pada satu
// bagian atau kolom dikosongkan mengirim null); Invalid Date (semua bagian terisi tetapi tanggal mustahil,
// mis. 31/02/2026) -> nilai lama dipertahankan, supaya filter tidak berganti ke '' di tengah pengetikan.
// Halaman riwayat transaksi kini memakai IsianTanggalString (Invalid Date ditahan di pemilih, filter hanya
// menerima 'YYYY-MM-DD' atau ''); fungsi ini tetap tersedia untuk pemakai tanpa pembungkus itu.
export const tanggalFilterDariPemilih = (tanggal, nilaiLama = '') => {
  if (tanggal === null || tanggal === undefined) return '';
  return adalahTanggalSah(tanggal) ? tanggalKeYMD(tanggal) : nilaiLama;
};
