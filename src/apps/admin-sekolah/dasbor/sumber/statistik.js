// Sumber rincian kehadiran: GET /dashboard/statistik-kehadiran yang sudah ada. `Hadir` di sana TIDAK memuat Terlambat.
import { angkaAtauNull, ambilAtauBelumTersedia, galatBentuk } from './muat.js';

export const JALUR_KEHADIRAN = '/api/v1/admin-sekolah/dashboard/statistik-kehadiran';

export function petakanKehadiran(badan) {
  const data = badan?.data;
  if (!data || typeof data !== 'object') throw galatBentuk();
  const angka = (kunci) => angkaAtauNull(data[kunci]) ?? 0;
  const terlambat = angka('Terlambat');
  const segmen = [
    { kunci: 'hadir', label: 'Hadir', jumlah: angka('Hadir') + terlambat },
    { kunci: 'sakit', label: 'Sakit terkonfirmasi', jumlah: angka('Sakit') },
    { kunci: 'izin', label: 'Izin terkonfirmasi', jumlah: angka('Izin') },
    { kunci: 'alpa', label: 'Tanpa keterangan', jumlah: angka('Tanpa Keterangan') },
  ];
  return { tanggal: badan.meta?.tanggal ?? null, segmen, terlambat, total: segmen.reduce((jumlah, s) => jumlah + s.jumlah, 0) };
}

export const ambilKehadiran = (klien) => (
  ambilAtauBelumTersedia(klien, JALUR_KEHADIRAN, petakanKehadiran, { params: { noCache: 1 } })
);

/** Persen terhadap yang tercatat (panjang batang penuh). */
export const persenSegmen = (jumlah, total) => (total > 0 ? `${((jumlah / total) * 100).toFixed(1).replace('.', ',')}%` : '0%');
