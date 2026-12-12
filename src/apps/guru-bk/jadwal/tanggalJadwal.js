// Tanggal Jadwal Konseling BK menurut HARI SEKOLAH (zona sekolah), bukan jam peramban, dengan aturan yang sama dengan backend
// (`layanan-jadwal.js`: buat selalu `cekLewat`, ubah `cekLewat` hanya bila tanggal berbeda dari tanggal asli jadwal; pesan
// `skema.js`: "Jadwal baru tidak boleh di tanggal yang sudah lewat"). `hariIniYMD` (YYYY-MM-DD, dari `hariIniDi(zona)`) selalu
// diberikan pemanggil. Fungsi murni.
import { formatTanggalYMD, parseTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const PESAN_TANGGAL_JADWAL_TIDAK_SAH = 'Tanggal tidak sah. Pilih tanggal dari kalender.';
export const PESAN_TANGGAL_JADWAL_LAMPAU = 'Tanggal tidak boleh sebelum hari ini. Jadwal lama hanya boleh tetap pada tanggal aslinya.';

/**
 * Tanggal awal formulir: tanggal jadwal yang diubah, tanggal eksplisit dari sumber lain (mis. slot kalender), atau hari ini
 * di zona sekolah untuk jadwal baru tanpa pilihan.
 */
export const tanggalAwalJadwal = ({ jadwal, awal, hariIniYMD }) => {
  if (jadwal) return parseTanggalYMD(jadwal.tanggal);
  if (awal?.tanggal) return awal.tanggal;
  return parseTanggalYMD(hariIniYMD);
};

/** Tanggal ASLI jadwal yang sedang diubah (YYYY-MM-DD), atau null untuk jadwal baru. Satu-satunya tanggal lampau yang sah. */
export const tanggalAsliJadwal = (jadwal) => {
  const cocok = /^(\d{4}-\d{2}-\d{2})/.exec(jadwal?.tanggal ?? '');
  return cocok ? cocok[1] : null;
};

/**
 * Apakah tanggal `ymd` boleh dipilih: hari ini di zona sekolah atau sesudahnya, atau tepat tanggal asli jadwal yang diubah
 * (tidak dipindah). Hari lampau lain, termasuk di antara tanggal asli dan hari ini, tidak boleh (backend menolaknya).
 */
export const tanggalBolehDipilih = (ymd, { tanggalAsli, hariIniYMD }) => (
  typeof ymd === 'string' && (ymd >= hariIniYMD || (tanggalAsli !== null && tanggalAsli !== undefined && ymd === tanggalAsli))
);

/**
 * Memeriksa tanggal pilihan saat kirim terhadap hari sekolah SAAT INI (dihitung ulang pemanggil saat submit). Mengembalikan
 * `{ ymd, galat }`; `ymd` dipakai langsung pada payload. `Invalid Date` ditolak.
 */
export const periksaTanggalJadwal = (tanggal, { tanggalAsli, hariIniYMD }) => {
  const ymd = formatTanggalYMD(tanggal);
  if (ymd === null) return { ymd: null, galat: PESAN_TANGGAL_JADWAL_TIDAK_SAH };
  if (!tanggalBolehDipilih(ymd, { tanggalAsli, hariIniYMD })) return { ymd, galat: PESAN_TANGGAL_JADWAL_LAMPAU };
  return { ymd, galat: null };
};
