// Aturan murni pemilih tanggal, jam, dan bulan: nama hari dan bulan, teks isian, isi kisi, dan batas. Tanggal selalu string
// 'YYYY-MM-DD', bulan 'YYYY-MM', tanpa zona waktu (dibaca dan ditulis dengan komponen lokal).
import { tanggalKeYMD, ymdKeTanggal } from './formatPemilih.js';

export const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const HARI_PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const BULAN_PANJANG = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
/** Kolom kalender: Senin di kiri. Sabtu dan Minggu netral; hanya libur resmi yang merah. */
export const URUTAN_HARI = [1, 2, 3, 4, 5, 6, 0];

const dua = (angka) => String(angka).padStart(2, '0');

/** "Rab, 23 Des 2026"; `tanpaHari` untuk isian sempit. Kosong atau tidak sah: ''. */
export function teksTanggal(ymd, { tanpaHari = false } = {}) {
  const d = ymdKeTanggal(ymd);
  if (!d) return '';
  const inti = `${d.getDate()} ${BULAN_PENDEK[d.getMonth()]} ${d.getFullYear()}`;
  return tanpaHari ? inti : `${HARI_PENDEK[d.getDay()]}, ${inti}`;
}

/** "Rabu, 23 Desember 2026" untuk label pembaca layar. */
export function labelHari(d) {
  return `${HARI_PANJANG[d.getDay()]}, ${d.getDate()} ${BULAN_PANJANG[d.getMonth()]} ${d.getFullYear()}`;
}

/** "07.00"; bukan jam sah: ''. */
export const teksJam = (jam) => (jam ? `${dua(jam.jam)}.${dua(jam.menit)}` : '');

export const bulanDari = (ymd) => String(ymd).slice(0, 7);

/** 'YYYY-MM' digeser `arah` bulan. */
export function geserBulan(ym, arah) {
  const [t, b] = ym.split('-').map(Number);
  const total = t * 12 + (b - 1) + arah;
  return `${String(Math.floor(total / 12)).padStart(4, '0')}-${dua((total % 12) + 1)}`;
}

export const namaBulanTahun = (ym) => `${BULAN_PANJANG[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

/** Sel sebulan: `kosong` sel di depan tanggal 1 (Senin di kiri), lalu satu butir per hari. */
export function isiBulan(ym) {
  const [t, b] = ym.split('-').map(Number);
  const awal = new Date(2000, b - 1, 1);
  awal.setFullYear(t);
  const hari = [];
  for (const d = new Date(awal); d.getMonth() === b - 1; d.setDate(d.getDate() + 1)) {
    hari.push({ ymd: tanggalKeYMD(d), tanggal: new Date(d), angka: d.getDate() });
  }
  return { kosong: (awal.getDay() + 6) % 7, hari };
}

export const diLuarBatas = (ymd, min, max) => Boolean((min && ymd < min) || (max && ymd > max));
export const jepitTanggal = (ymd, min, max) => (min && ymd < min ? min : max && ymd > max ? max : ymd);

/** Lama dari `mulai` ke `selesai` untuk kaki pemilih jam selesai. */
export function teksLama(mulai, selesai) {
  const d = selesai.jam * 60 + selesai.menit - mulai.jam * 60 - mulai.menit;
  return d > 0 ? `${d} menit` : 'Sebelum mulai';
}

/** Jam awal roda bila isian kosong: 45 menit sesudah `acuan` (jam mulai), atau 07.00. */
export function jamAwal(nilai, acuan) {
  if (nilai) return nilai;
  if (!acuan) return { jam: 7, menit: 0 };
  const total = Math.min(23 * 60 + 59, acuan.jam * 60 + acuan.menit + 45);
  return { jam: Math.floor(total / 60), menit: total % 60 };
}

/** Panah pindah di dalam kisi tombol berkelas `kelas`; butir nonaktif tidak menerima fokus. */
export const geserKisi = (e, kelas, loncatan) => {
  const langkah = loncatan[e.key];
  if (!langkah) return;
  e.preventDefault();
  e.stopPropagation();
  const semua = [...e.currentTarget.querySelectorAll(kelas)];
  const tujuan = semua[semua.indexOf(e.target) + langkah];
  if (tujuan && !tujuan.disabled) tujuan.focus();
};
