/**
 * Keputusan murni tampilan satu baris daftar semester (`GET /admin-sekolah/semester-ajaran`).
 * Bidang dari backend: `is_aktif` dan `is_locked` milik semester; `TahunAjaran.{is_aktif,is_locked}` milik tahun ajarannya.
 */
import { formatRentangTanggal } from '../tanggalSemester.js';

export function statusBarisSemester(item) {
  const aktif = item?.is_aktif === true;
  const terkunci = item?.is_locked === true;
  const tahunTerkunci = item?.TahunAjaran?.is_locked === true;
  return {
    aktif,
    labelStatus: aktif ? 'Aktif' : 'Nonaktif',
    terkunci,
    labelKunci: terkunci ? 'Terkunci' : 'Terbuka',
    tahunTerkunci,
  };
}

/**
 * Kolom periode (W9-1). `null` = belum diisi; semester aktif tanpa tanggal perlu dilengkapi karena rekap mengikutinya.
 * Bidang yang tidak dikirim sama sekali (server lama) ditampilkan sebagai strip tanpa tanda.
 */
export function periodeBaris(item) {
  if (item?.tanggal_mulai === undefined) return { teks: '-', perluDiisi: false };
  const rentang = formatRentangTanggal(item.tanggal_mulai, item.tanggal_selesai);
  return { teks: rentang || 'Belum diisi', perluDiisi: !rentang && item.is_aktif === true };
}
