// `meta.presensi_mulai` (operasional.MD backend 38.7): angka presensi pegawai dihitung mulai tanggal presensi pertama
// sekolah. Di data layar: bidang tidak ada = server lama atau sakelar mati (perilaku lama); null = belum pernah ada presensi.
import { adalahYMD, formatTanggal } from '../agenda-akademik/aturanAgenda.js';

/** Menyalin `presensi_mulai` dari `meta` ke data. Sakelar mati (`presensi_aktif: false`) didahulukan: null-nya tidak dibaca. */
export function denganPresensiMulai(data, meta) {
  const mulai = meta?.presensi_mulai;
  if (meta?.presensi_aktif === false || !(mulai === null || adalahYMD(mulai))) return data;
  return { ...data, presensi_mulai: mulai };
}

export const sebelumPresensiMulai = (tanggal, mulai) => mulai === null || (adalahYMD(mulai) && tanggal < mulai);

/** Alasan angka atau baris kosong sejak `tanggal` (awal rentang); null bila `tanggal` sudah dihitung. */
export function keteranganPresensiMulai(mulai, tanggal) {
  if (!sebelumPresensiMulai(tanggal, mulai)) return null;
  return mulai === null
    ? 'Belum ada presensi pegawai yang tercatat di sekolah ini.'
    : `Presensi pegawai baru dicatat mulai ${formatTanggal(mulai, { denganHari: false })}.`;
}
