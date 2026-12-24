// Sumber rincian kehadiran: GET /dashboard/statistik-kehadiran yang sudah ada. `Hadir` di sana TIDAK memuat Terlambat.
// Server baru menambah `meta.murid_wajib`, `belum_tercatat`, `persen_hadir`, dan `sementara` (operasional.MD bagian 103):
// pembaginya murid wajib, bukan yang sudah tercatat. Server lama tanpa `meta.murid_wajib` dibaca seperti semula.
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
  const meta = badan.meta ?? {};
  const tanggal = meta.tanggal ?? null;
  if (meta.murid_wajib === undefined) return { tanggal, segmen, terlambat, total: segmen.reduce((jumlah, s) => jumlah + s.jumlah, 0) };
  const belum = angkaAtauNull(meta.belum_tercatat) ?? 0;
  segmen.push({ kunci: 'belum', label: 'Belum tercatat', jumlah: belum });
  const total = angkaAtauNull(meta.murid_wajib) ?? 0;
  return {
    tanggal,
    segmen,
    terlambat,
    total,
    // Belum satu pun tercatat: '-' seperti kartu "Hadir hari ini", bukan 0%.
    persenHadir: belum === total ? null : angkaAtauNull(meta.persen_hadir),
    sementara: meta.sementara === true,
  };
}

export const ambilKehadiran = (klien) => (
  ambilAtauBelumTersedia(klien, JALUR_KEHADIRAN, petakanKehadiran, { params: { noCache: 1 } })
);

const satuDesimal = (persen) => `${persen.toFixed(1).replace('.', ',')}%`;

/**
 * Persen satu segmen terhadap panjang batang penuh. `dariServer` (persen hadir dari server) dipakai apa adanya; null berarti
 * tidak ada murid wajib, jadi '-' dan bukan 0%.
 */
export const persenSegmen = (jumlah, total, dariServer) => {
  if (dariServer !== undefined) return dariServer === null ? '-' : satuDesimal(dariServer);
  return total > 0 ? satuDesimal((jumlah / total) * 100) : '0%';
};
