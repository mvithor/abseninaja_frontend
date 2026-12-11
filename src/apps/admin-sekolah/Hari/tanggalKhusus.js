import { adalahTanggalSah, ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';

// Nilai tanggal_khusus ke Date untuk PemilihTanggal. Dari API berupa string ('YYYY-MM-DD' atau ISO),
// dari pemilih berupa Date. 'YYYY-MM-DD' dibaca sebagai tengah malam lokal supaya tanggalnya tidak
// bergeser; string ISO lengkap dibaca apa adanya oleh Date; string kosong atau sampah dari API menjadi null. Date dari pemilih
// dipertahankan apa adanya, termasuk Invalid Date, supaya ketikan parsial tidak dikosongkan dan galat MUI tampil.
export function tanggalKhususKePemilih(nilai) {
  if (!nilai) return null;
  if (nilai instanceof Date) return nilai;
  if (typeof nilai !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(nilai.trim())) return ymdKeTanggal(nilai);
  const tanggal = new Date(nilai);
  return adalahTanggalSah(tanggal) ? tanggal : null;
}
