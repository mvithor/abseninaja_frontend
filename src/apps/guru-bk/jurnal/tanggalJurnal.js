// Tanggal Jurnal BK menurut HARI SEKOLAH (zona sekolah), bukan jam peramban. Server menolak tanggal setelah hari ini
// di zona sekolah, jadi tanggal bawaan dan validasi memakai acuan yang sama. Fungsi murni: `hariIniYMD` (YYYY-MM-DD,
// dari `hariIniDi(zona)`) selalu diberikan pemanggil.
import { formatTanggalYMD, parseTanggalYMD } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';

export const PESAN_TANGGAL_TIDAK_SAH = 'Tanggal tidak sah. Pilih tanggal dari kalender.';
export const PESAN_TANGGAL_SETELAH_HARI_INI = 'Tanggal tidak boleh setelah hari ini.';

/** Tanggal awal formulir: tanggal entri yang diubah, atau hari ini di zona sekolah untuk catatan baru. */
export const tanggalAwalJurnal = (entri, hariIniYMD) => (
  entri ? parseTanggalYMD(entri.tanggal) : parseTanggalYMD(hariIniYMD)
);

/**
 * Memeriksa satu tanggal pilihan: dibentuk menjadi YMD SEKALI, lalu dibandingkan dengan hari sekolah saat ini (dipanggil saat
 * kirim, bukan hasil render lama). Mengembalikan `{ ymd, galat }`: `ymd` dipakai langsung pada payload (tidak dibentuk ulang),
 * `galat` berisi pesan bila tanggal tidak sah (mis. `Invalid Date` dari pemilih) atau setelah hari sekolah. Tanggal kosong
 * (null) bukan galat di sini: pemeriksaan isian wajib ada pada pemanggil.
 */
export const periksaTanggalJurnal = (tanggal, hariIniYMD) => {
  if (tanggal === null || tanggal === undefined) return { ymd: null, galat: null };
  const ymd = formatTanggalYMD(tanggal);
  if (ymd === null) return { ymd: null, galat: PESAN_TANGGAL_TIDAK_SAH };
  if (/^\d{4}-\d{2}-\d{2}$/.test(hariIniYMD ?? '') && ymd > hariIniYMD) return { ymd, galat: PESAN_TANGGAL_SETELAH_HARI_INI };
  return { ymd, galat: null };
};

/** Pesan galat tanggal (tidak sah atau setelah hari sekolah) atau null. */
export const galatTanggalJurnal = (tanggal, hariIniYMD) => periksaTanggalJurnal(tanggal, hariIniYMD).galat;
