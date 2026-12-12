// Tanggal Jurnal BK menurut HARI SEKOLAH (zona sekolah), bukan jam peramban. Server menolak tanggal setelah hari ini
// di zona sekolah, jadi tanggal bawaan dan validasi memakai acuan yang sama. Fungsi murni: `hariIniYMD` (YYYY-MM-DD,
// dari `hariIniDi(zona)`) selalu diberikan pemanggil.
import { formatTanggalYMD, parseTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const PESAN_TANGGAL_SETELAH_HARI_INI = 'Tanggal tidak boleh setelah hari ini.';

/** Tanggal awal formulir: tanggal entri yang diubah, atau hari ini di zona sekolah untuk catatan baru. */
export const tanggalAwalJurnal = (entri, hariIniYMD) => (
  entri ? parseTanggalYMD(entri.tanggal) : parseTanggalYMD(hariIniYMD)
);

/**
 * Validasi ulang tanggal pilihan terhadap hari sekolah saat ini (dipanggil saat kirim, bukan hasil render lama).
 * Mengembalikan pesan galat atau null bila sah. Tanggal kosong ditangani pemeriksaan isian wajib pemanggil.
 */
export const galatTanggalJurnal = (tanggal, hariIniYMD) => {
  const ymd = formatTanggalYMD(tanggal);
  if (ymd === null || !/^\d{4}-\d{2}-\d{2}$/.test(hariIniYMD ?? '')) return null;
  return ymd > hariIniYMD ? PESAN_TANGGAL_SETELAH_HARI_INI : null;
};
