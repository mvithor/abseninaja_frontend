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

/** Tanggal paling awal yang boleh dikoreksi (operasional.MD backend 38.7): presensi pertama sekolah, atau `hariIni` bila belum
 * pernah ada. undefined = server lama atau sakelar mati, tanpa batas bawah. */
export const batasKoreksi = (mulai, hariIni) => {
  if (mulai === null) return hariIni;
  return adalahYMD(mulai) ? mulai : undefined;
};

/** Penolakan untuk `tanggal` sebelum `batasKoreksi`; null bila boleh dikoreksi. */
export function pesanBatasKoreksi(mulai, tanggal, hariIni) {
  const batas = batasKoreksi(mulai, hariIni);
  if (!batas || !adalahYMD(tanggal) || tanggal >= batas) return null;
  const teks = formatTanggal(batas, { denganHari: false });
  return mulai === null
    ? `Belum ada presensi di sekolah ini, jadi koreksi hanya untuk hari ini, ${teks}.`
    : `Koreksi hanya dapat dibuat mulai ${teks}, tanggal presensi pertama di sekolah ini.`;
}

export const KODE_SEBELUM_PRESENSI_MULAI = 'SEBELUM_PRESENSI_MULAI';

/**
 * Alert `msg` server di dialog koreksi. Galat 409 batas tanggal sudah tampil sebagai teks bantu di bawah Tanggal
 * (`pesanBatasKoreksi`, satu format tanggal): alert yang sama tidak ditampilkan lagi. Selama batas di layar belum
 * memuat ulang (`pesanBatas` null) alert tetap tampil supaya penolakan tidak diam.
 */
export const tampilkanGalatServerKoreksi = (kode, pesanBatas) => !(kode === KODE_SEBELUM_PRESENSI_MULAI && pesanBatas);
