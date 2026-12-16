// Waktu PPDB menurut zona SEKOLAH: isian form dibaca sebagai jam dinding sekolah, bukan jam perangkat.
import dayjs from 'dayjs';
import { TZ_LABEL, useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { sekarangSekolah, tanggalDiSekolah } from '../../../utils/waktuSekolah.js';
import { jamDiZona } from '../../presensi-pegawai/aturanPresensi.js';
import { keIsoSekolah } from '../pengumuman/aturan.js';

export const OPSI_SEDANG = { dateStyle: 'medium', timeStyle: 'short' };
export const OPSI_RINCI = {
  year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit',
};

/** ISO -> dayjs berisi jam dinding sekolah (nilai pemilih). Kosong atau tidak sah -> null. */
export function keDayjsSekolah(nilai, zona) {
  if (!nilai) return null;
  const saat = new Date(nilai);
  if (Number.isNaN(saat.getTime())) return null;
  return dayjs(`${tanggalDiSekolah(saat, zona)}T${jamDiZona(saat.toISOString(), zona)}`);
}

/** Tanggal dan jam dari pemilih (jam dinding sekolah) -> ISO UTC; kosong atau tidak sah -> ''. */
export function gabungKeIso(tanggal, jam, zona) {
  const dasar = (tanggal?.isValid() && tanggal) || (jam?.isValid() && jam);
  if (!dasar) return '';
  const waktu = jam?.isValid() ? jam : dasar;
  return keIsoSekolah(dasar.format('YYYY-MM-DD'), waktu.format('HH:mm'), zona) ?? '';
}

export function formatWaktuPpdb(nilai, zona, opsi = OPSI_SEDANG) {
  if (!nilai) return '-';
  const saat = new Date(nilai);
  return Number.isNaN(saat.getTime()) ? '-' : saat.toLocaleString('id-ID', { ...opsi, timeZone: zona });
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
    labelZona: TZ_LABEL[zona] ?? zona,
    toDayjs: (nilai) => keDayjsSekolah(nilai, zona),
    mergeDateTimeToIso: (tanggal, jam) => gabungKeIso(tanggal, jam, zona),
    // Dipakai saat jam diisi sebelum tanggal: tanggalnya hari ini di sekolah.
    hariSekolah: () => dayjs(sekarangSekolah(zona)),
  };
}

export function useFormatWaktuPpdb(opsi) {
  const zona = useSchoolTimezone();
  return (nilai) => formatWaktuPpdb(nilai, zona, opsi);
}
