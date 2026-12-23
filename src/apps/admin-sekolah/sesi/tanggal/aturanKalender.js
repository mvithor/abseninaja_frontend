// Aturan murni kalender halaman Sesi Mengajar: kisi Senin sampai Minggu, papan ketik, dan penanda libur.
// Tanggal selalu 'YYYY-MM-DD'; hitungannya memakai UTC agar tidak terpeleset zona perangkat. Tanpa React.
import { geserBulan, rentangBulan } from '../../../agenda-akademik/aturanAgenda.js';
import { geserTanggal, judulTanggal } from '../aturan.js';

export const HARI_KOLOM = Object.freeze([
  ['Sen', 'Senin'], ['Sel', 'Selasa'], ['Rab', 'Rabu'], ['Kam', 'Kamis'], ['Jum', 'Jumat'], ['Sab', 'Sabtu'], ['Min', 'Minggu'],
].map(([pendek, panjang]) => Object.freeze({ pendek, panjang })));

/** 0 untuk Senin sampai 6 untuk Minggu. */
const kolom = (ymd) => (new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Baris kisi bulan 'YYYY-MM': tujuh sel per baris, null di luar bulan. */
export function mingguBulan(bulan) {
  const { dari, sampai } = rentangBulan(bulan);
  const sel = Array(kolom(dari)).fill(null);
  const akhir = Number(sampai.slice(8));
  for (let hari = 1; hari <= akhir; hari += 1) sel.push(`${bulan}-${String(hari).padStart(2, '0')}`);
  while (sel.length % 7) sel.push(null);
  return Array.from({ length: sel.length / 7 }, (_, i) => sel.slice(i * 7, i * 7 + 7));
}

/** Tanggal yang sama di bulan lain; 31 menjadi hari terakhir bulan yang lebih pendek. */
export function geserBulanTanggal(ymd, jumlah) {
  const bulan = geserBulan(ymd.slice(0, 7), jumlah);
  const akhir = rentangBulan(bulan).sampai;
  const sama = `${bulan}${ymd.slice(7)}`;
  return sama > akhir ? akhir : sama;
}

const TUJUAN = {
  ArrowLeft: (t) => geserTanggal(t, -1),
  ArrowRight: (t) => geserTanggal(t, 1),
  ArrowUp: (t) => geserTanggal(t, -7),
  ArrowDown: (t) => geserTanggal(t, 7),
  Home: (t) => geserTanggal(t, -kolom(t)),
  End: (t) => geserTanggal(t, 6 - kolom(t)),
  PageUp: (t, shift) => geserBulanTanggal(t, shift ? -12 : -1),
  PageDown: (t, shift) => geserBulanTanggal(t, shift ? 12 : 1),
};

/** Tanggal tujuan sebuah tekanan tombol di kisi; null bila tombolnya bukan urusan kisi. */
export function tanggalDariTombol(ymd, { key, shiftKey, altKey, ctrlKey, metaKey }) {
  if (altKey || ctrlKey || metaKey) return null;
  return TUJUAN[key]?.(ymd, shiftKey) ?? null;
}

/**
 * Tanggal libur dari `GET kalender-akademik`. Hanya keputusan server (`sifat`), jadi akhir pekan sekolah enam hari
 * tidak ikut. Tanggal di luar semester bukan libur.
 */
export const tanggalLibur = (hari) => new Set(
  (hari ?? []).filter((h) => h?.sifat === 'LIBUR' && h.sumber !== 'SEMESTER').map((h) => h.tanggal),
);

/** Nama tombol tanggal untuk pembaca layar. */
export const namaTanggal = (ymd, { libur, hariIni } = {}) => (
  [judulTanggal(ymd), libur && 'hari libur', hariIni && 'hari ini'].filter(Boolean).join(', ')
);
