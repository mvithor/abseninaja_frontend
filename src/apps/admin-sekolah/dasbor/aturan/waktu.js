// Tanggal dan jam dasbor admin menurut zona SEKOLAH, bukan zona perangkat. Tanpa React.
import { NAMA_BULAN, adalahYMD, hariIniDiZona, selisihHari } from '../../../agenda-akademik/aturanAgenda.js';

export const ZONA_BAWAAN = 'Asia/Jakarta';
const LABEL_ZONA = Object.freeze({ 'Asia/Jakarta': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' });
const NAMA_HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export const zonaSah = (zona) => (LABEL_ZONA[zona] ? zona : ZONA_BAWAAN);
export const labelZona = (zona) => LABEL_ZONA[zonaSah(zona)];
export const tanggalDiZona = (zona, sekarang = new Date()) => hariIniDiZona(zonaSah(zona), sekarang);

const pemformatJam = new Map();
function bagianJam(zona, sekarang) {
  const sah = zonaSah(zona);
  if (!pemformatJam.has(sah)) {
    pemformatJam.set(sah, new Intl.DateTimeFormat('en-GB', { timeZone: sah, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  }
  return Object.fromEntries(pemformatJam.get(sah).formatToParts(sekarang).map((p) => [p.type, p.value]));
}

/** Detik sejak tengah malam di zona sekolah (selisih zona Indonesia selalu menit utuh). */
export const detikDiZona = (zona, sekarang = new Date()) => menitDiZona(zona, sekarang) * 60 + sekarang.getUTCSeconds();

/** '15:00' atau '15:00:45' menjadi detik; null bila tidak dikenali. */
export function detikDariJam(jam) {
  const menit = menitDariJam(jam);
  if (menit === null) return null;
  const detik = Number(/^\d{1,2}[:.]\d{2}[:.](\d{2})/.exec(String(jam))?.[1] ?? 0);
  return menit * 60 + detik;
}

/** Menit sejak tengah malam di zona sekolah. */
export function menitDiZona(zona, sekarang = new Date()) {
  const { hour, minute } = bagianJam(zona, sekarang);
  return Number(hour) * 60 + Number(minute);
}

/** 'HH.MM WIB'; '' bila waktunya tidak sah. */
export function jamBerzona(zona, waktu) {
  const tanggal = new Date(waktu);
  if (waktu == null || Number.isNaN(tanggal.getTime())) return '';
  const { hour, minute } = bagianJam(zona, tanggal);
  return `${hour}.${minute} ${labelZona(zona)}`;
}

const urai = (ymd) => {
  const [tahun, bulan, hari] = ymd.split('-').map(Number);
  return { tahun, bulan, hari, hariKe: new Date(Date.UTC(tahun, bulan - 1, hari)).getUTCDay() };
};

export const namaHari = (ymd) => (adalahYMD(ymd) ? NAMA_HARI[urai(ymd).hariKe] : '');
export const hariPendek = (ymd) => namaHari(ymd).slice(0, 3);
export const angkaTanggal = (ymd) => (adalahYMD(ymd) ? urai(ymd).hari : '');
/** '27 Jan' */
export const tanggalPendek = (ymd) => (adalahYMD(ymd) ? `${urai(ymd).hari} ${NAMA_BULAN[urai(ymd).bulan - 1].slice(0, 3)}` : '');
/** 'Senin, 25 Januari 2027' */
export function judulTanggal(ymd) {
  if (!adalahYMD(ymd)) return '';
  const { tahun, bulan, hari } = urai(ymd);
  return `${namaHari(ymd)}, ${hari} ${NAMA_BULAN[bulan - 1]} ${tahun}`;
}

/** '07:00' atau '07.00' (boleh berdetik) menjadi menit; null bila tidak dikenali. */
export function menitDariJam(jam) {
  const cocok = /^(\d{1,2})[:.](\d{2})/.exec(String(jam ?? ''));
  if (!cocok) return null;
  const menit = Number(cocok[1]) * 60 + Number(cocok[2]);
  return menit < 24 * 60 ? menit : null;
}

/** '07:00' untuk tampilan. */
export function jamTampil(jam) {
  const menit = menitDariJam(jam);
  if (menit === null) return jam ? String(jam) : '-';
  return `${String(Math.floor(menit / 60)).padStart(2, '0')}:${String(menit % 60).padStart(2, '0')}`;
}

/** Lama dalam menit: '40 menit', '1,5 jam', '3 jam' (dibulatkan ke setengah jam terdekat). */
export function teksDurasi(menit) {
  if (!Number.isFinite(menit) || menit < 1) return 'kurang dari 1 menit';
  if (menit < 60) return `${Math.floor(menit)} menit`;
  const jam = Math.round(menit / 30) / 2;
  return `${String(jam).replace('.', ',')} jam`;
}

/** 'baru saja', '2 jam lalu', 'kemarin', '2 hari lalu'; '' bila bukan waktu yang sah. */
export function teksDiajukan(iso, zona, sekarang = new Date()) {
  const waktu = new Date(iso);
  if (!iso || Number.isNaN(waktu.getTime())) return '';
  const hari = selisihHari(tanggalDiZona(zona, waktu), tanggalDiZona(zona, sekarang));
  if (hari === 1) return 'kemarin';
  if (hari > 1) return `${hari} hari lalu`;
  const menit = Math.floor((sekarang.getTime() - waktu.getTime()) / 60000);
  if (menit < 1) return 'baru saja';
  if (menit < 60) return `${menit} menit lalu`;
  return `${Math.floor(menit / 60)} jam lalu`;
}
