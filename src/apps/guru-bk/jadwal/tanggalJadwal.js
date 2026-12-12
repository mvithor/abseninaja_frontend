// Tanggal Jadwal Konseling BK menurut HARI SEKOLAH (zona sekolah), bukan jam peramban. `hariIniYMD` (YYYY-MM-DD, dari
// `hariIniDi(zona)`) selalu diberikan pemanggil. Fungsi murni.
import { formatTanggalYMD, parseTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const PESAN_TANGGAL_JADWAL_TIDAK_SAH = 'Tanggal tidak sah. Pilih tanggal dari kalender.';
export const PESAN_TANGGAL_JADWAL_LAMPAU = 'Tanggal tidak boleh sebelum hari ini.';

/**
 * Tanggal awal formulir: tanggal jadwal yang diubah, tanggal eksplisit dari sumber lain (mis. slot kalender), atau hari ini
 * di zona sekolah untuk jadwal baru tanpa pilihan.
 */
export const tanggalAwalJadwal = ({ jadwal, awal, hariIniYMD }) => {
  if (jadwal) return parseTanggalYMD(jadwal.tanggal);
  if (awal?.tanggal) return awal.tanggal;
  return parseTanggalYMD(hariIniYMD);
};

/**
 * Batas bawah pemilih: hari ini di zona sekolah, kecuali tanggal awal sudah lebih awal (jadwal lama yang masih
 * "Terjadwal" tetap boleh diubah tanpa dipaksa pindah tanggal). Mengembalikan YMD.
 */
export const batasBawahJadwal = (tanggalAwal, hariIniYMD) => {
  const awalYMD = formatTanggalYMD(tanggalAwal);
  return awalYMD !== null && awalYMD < hariIniYMD ? awalYMD : hariIniYMD;
};

/**
 * Memeriksa tanggal pilihan saat kirim terhadap hari sekolah SAAT INI. Mengembalikan `{ ymd, galat }`; `ymd` dipakai langsung
 * pada payload. Tanggal yang tidak sah (`Invalid Date`) atau sebelum batas bawah ditolak.
 */
export const periksaTanggalJadwal = (tanggal, { tanggalAwal, hariIniYMD }) => {
  const ymd = formatTanggalYMD(tanggal);
  if (ymd === null) return { ymd: null, galat: PESAN_TANGGAL_JADWAL_TIDAK_SAH };
  if (ymd < batasBawahJadwal(tanggalAwal, hariIniYMD)) return { ymd, galat: PESAN_TANGGAL_JADWAL_LAMPAU };
  return { ymd, galat: null };
};
