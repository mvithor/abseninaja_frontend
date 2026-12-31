// Waktu PPDB menurut zona SEKOLAH: isian form dibaca sebagai jam dinding sekolah, bukan jam perangkat.
import dayjs from 'dayjs';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { sekarangSekolah } from '../../../utils/waktuSekolah.js';
import { labelZona, zonaSah } from '../dasbor/aturan/waktu.js';

export const OPSI_SEDANG = { dateStyle: 'medium', timeStyle: 'short' };
export const OPSI_RINCI = {
  year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit',
};

// Zona sekolah Indonesia tanpa DST, jadi selisihnya tetap. Lewat Intl dan Date.UTC, tahun yang baru terketik sebagian
// (0002, 0202) tidak kembali utuh: tahun 0 sampai 99 menjadi 19xx, tahun lama mendapat selisih berdetik dan kehilangan nol.
const SELISIH_JAM = { 'Asia/Jakarta': 7, 'Asia/Makassar': 8, 'Asia/Jayapura': 9 };

/** ISO -> dayjs berisi jam dinding sekolah (nilai pemilih). Kosong atau tidak sah -> null. */
export function keDayjsSekolah(nilai, zona) {
  if (!nilai) return null;
  const saat = new Date(nilai);
  if (Number.isNaN(saat.getTime())) return null;
  const dinding = new Date(saat.getTime() + SELISIH_JAM[zonaSah(zona)] * 3600000);
  const hasil = new Date();
  hasil.setFullYear(dinding.getUTCFullYear(), dinding.getUTCMonth(), dinding.getUTCDate());
  hasil.setHours(dinding.getUTCHours(), dinding.getUTCMinutes(), 0, 0);
  return dayjs(hasil);
}

/** Tanggal dan jam dari pemilih (jam dinding sekolah) -> ISO UTC; kosong atau tidak sah -> ''. */
export function gabungKeIso(tanggal, jam, zona) {
  const dasar = (tanggal?.isValid() && tanggal) || (jam?.isValid() && jam);
  if (!dasar) return '';
  const waktu = jam?.isValid() ? jam : dasar;
  const saat = new Date(0);
  saat.setUTCFullYear(dasar.year(), dasar.month(), dasar.date());
  saat.setUTCHours(waktu.hour() - SELISIH_JAM[zonaSah(zona)], waktu.minute(), 0, 0);
  return saat.toISOString();
}

/**
 * Seperti `gabungKeIso`, untuk perubahan pada pemilih JAM. Tanggal yang belum diisi menjadi hari ini di sekolah hanya
 * bila jamnya sah; jam yang dikosongkan atau belum lengkap tidak boleh mengisi batas waktu apa pun.
 */
export function gabungJamKeIso(tanggal, jam, zona) {
  return gabungKeIso(tanggal || (jam?.isValid() ? dayjs(sekarangSekolah(zona)) : null), jam, zona);
}

export function formatWaktuPpdb(nilai, zona, opsi = OPSI_SEDANG) {
  if (!nilai) return '-';
  const saat = new Date(nilai);
  return Number.isNaN(saat.getTime()) ? '-' : saat.toLocaleString('id-ID', { ...opsi, timeZone: zonaSah(zona) });
}

/** 'DD-MM-YYYY HH:mm' di zona sekolah. */
export function formatAngkaPpdb(nilai, zona) {
  const d = keDayjsSekolah(nilai, zona);
  return d ? d.format('DD-MM-YYYY HH:mm') : '-';
}

export function useWaktuPpdb() {
  const zona = useSchoolTimezone();
  return {
    zona,
    labelZona: labelZona(zona),
    toDayjs: (nilai) => keDayjsSekolah(nilai, zona),
    mergeDateTimeToIso: (tanggal, jam) => gabungKeIso(tanggal, jam, zona),
    mergeTimeToIso: (tanggal, jam) => gabungJamKeIso(tanggal, jam, zona),
  };
}

export function useFormatWaktuPpdb(opsi) {
  const zona = useSchoolTimezone();
  return (nilai) => formatWaktuPpdb(nilai, zona, opsi);
}
