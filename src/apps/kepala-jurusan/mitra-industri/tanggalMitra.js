import { adalahTanggalSah, ymdKeTanggal } from '../../../components/forms/pemilih/formatPemilih.js';

// Nilai tanggal_mulai_kemitraan di state form berupa string dari API ('YYYY-MM-DD' atau ISO) atau
// Date hasil pemilih. Untuk pemilih diubah menjadi Date lokal: 'YYYY-MM-DD' dibaca dengan komponen
// lokal (ymdKeTanggal) supaya tidak bergeser sehari di zona waktu di barat UTC; bentuk lain tetap
// dibaca seperti semula (new Date). Kosong atau tidak sah menjadi null.
export function bacaTanggalMitra(nilai) {
  if (!nilai) return null;
  if (nilai instanceof Date) return adalahTanggalSah(nilai) ? nilai : null;
  const lokal = ymdKeTanggal(nilai);
  if (lokal) return lokal;
  const umum = new Date(nilai);
  return adalahTanggalSah(umum) ? umum : null;
}
