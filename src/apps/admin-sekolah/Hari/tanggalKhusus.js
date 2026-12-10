import { adalahTanggalSah, ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';

// Nilai tanggal_khusus ke Date untuk PemilihTanggal. Dari API berupa string ('YYYY-MM-DD' atau ISO),
// dari pemilih berupa Date. 'YYYY-MM-DD' dibaca sebagai tengah malam lokal supaya tanggalnya tidak
// bergeser; string ISO lengkap dibaca apa adanya oleh Date; kosong atau tidak sah menjadi null.
export function tanggalKhususKePemilih(nilai) {
  if (!nilai) return null;
  if (nilai instanceof Date) return adalahTanggalSah(nilai) ? nilai : null;
  if (typeof nilai !== 'string') return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(nilai.trim())) return ymdKeTanggal(nilai);
  const tanggal = new Date(nilai);
  return adalahTanggalSah(tanggal) ? tanggal : null;
}
