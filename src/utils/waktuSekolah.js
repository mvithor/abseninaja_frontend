// "Hari ini", jam tampil, dan batas waktu menurut zona SEKOLAH, bukan zona perangkat (keputusan pemilik 16 Des 2026).
// Pemilih dan kalender membaca Date lewat komponen lokalnya, jadi jam dinding sekolah diwakili Date lokal berangka sama.
import { hariIniDiZona } from '../apps/agenda-akademik/aturanAgenda.js';
import { jamSekarangDiZona } from '../apps/presensi-pegawai/aturanPresensi.js';
import { ymdKeTanggal } from '../components/forms/pemilih/formatPemilih.js';

const POLA_TANGGAL_POLOS = /^\d{4}-\d{2}-\d{2}$/;
const zonaAtauBawaan = (zona) => zona || 'Asia/Jakarta';

/** 'YYYY-MM-DD' hari ini di sekolah. */
export const hariIniSekolah = (zona, sekarang = new Date()) => hariIniDiZona(zonaAtauBawaan(zona), sekarang);

/** Hari ini di sekolah sebagai Date lokal pukul 00.00 (nilai pemilih tanggal). */
export const tanggalSekolah = (zona) => ymdKeTanggal(hariIniSekolah(zona));

/** Jam dinding sekolah saat ini sebagai Date lokal (nilai pemilih jam, `getNow` kalender). */
export function sekarangSekolah(zona, sekarang = new Date()) {
  const hasil = ymdKeTanggal(hariIniSekolah(zona, sekarang));
  const [jam, menit, detik] = jamSekarangDiZona(zonaAtauBawaan(zona), sekarang).split(':').map(Number);
  hasil.setHours(jam, menit, detik, 0);
  return hasil;
}

/** Tanggal menurut sekolah dari satu saat mutlak. Tanggal polos dibiarkan; kosong atau tidak terbaca -> ''. */
export function tanggalDiSekolah(nilai, zona) {
  if (!nilai) return '';
  if (typeof nilai === 'string' && POLA_TANGGAL_POLOS.test(nilai)) return nilai;
  const saat = new Date(nilai);
  return Number.isNaN(saat.getTime()) ? '' : hariIniSekolah(zona, saat);
}
