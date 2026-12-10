import { adalahTanggalSah, ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';

const POLA_YMD_MURNI = /^\d{4}-\d{2}-\d{2}$/;

// Nilai tanggal_mulai_kemitraan di state form berupa string dari API ('YYYY-MM-DD' atau ISO) atau
// Date hasil pemilih. Untuk pemilih diubah menjadi Date:
// - Date dikembalikan apa adanya, termasuk Invalid Date (tanggal mustahil yang diketik, mis. 31/02/2026),
//   supaya galat bawaan MUI tetap tampil; induk sudah mengubah Invalid Date menjadi null saat dikirim.
// - String 'YYYY-MM-DD' murni dibaca dengan komponen lokal (ymdKeTanggal) supaya tidak bergeser sehari
//   di zona waktu di barat UTC.
// - String ISO dengan waktu atau offset ('2025-03-04T17:00:00.000Z') dibaca dengan new Date, sama seperti
//   formatDateToYYYYMMDD di induknya, supaya tampilan dan payload tidak berbeda satu hari.
// Kosong atau string tidak sah menjadi null.
export function bacaTanggalMitra(nilai) {
  if (!nilai) return null;
  if (nilai instanceof Date) return nilai;
  if (typeof nilai === 'string' && POLA_YMD_MURNI.test(nilai.trim())) return ymdKeTanggal(nilai);
  const umum = new Date(nilai);
  return adalahTanggalSah(umum) ? umum : null;
}
