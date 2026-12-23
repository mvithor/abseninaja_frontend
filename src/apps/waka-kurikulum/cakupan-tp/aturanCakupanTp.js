// Aturan teks layar Cakupan TP Waka Kurikulum. Murni (tanpa React dan axios). Kontrak: operasional.MD backend bagian 56.
// Semua angka, termasuk persentase, berasal dari server; web hanya menuliskannya.

import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';

export const BELUM_ADA_TP = 'Belum ada TP';

export const CARA_MEMBACA = Object.freeze([
  'TP tercakup: TP yang sudah muncul di jurnal minimal satu kali, dari seluruh TP di kelas LAD pengampu.',
  'Pertemuan berjurnal: tanggal yang diisi jurnal. Jurnal tanpa TP: tanggal berjurnal tanpa satu pun TP.',
  'Belum ada TP (bukan 0%): fitur LAD belum menyala, kelas LAD belum ada, atau susunan TP masih kosong.',
  'Angka per pengampu dan hanya dari jurnal akunnya; jurnal guru pengganti atau pengampu sebelumnya tidak ikut.',
  'Urut kelas lalu mapel, bukan peringkat. Guru tidak aktif tidak ditampilkan.',
]);

export const PESAN_LAD_MATI = 'Fitur LAD belum menyala di sekolah ini, jadi belum ada TP yang dapat dihitung. Jumlah pertemuan '
  + 'berjurnal tetap ditampilkan.';
export const PESAN_TANPA_SEMESTER = 'Belum ada semester aktif. Minta admin sekolah mengaktifkan semester, atau pilih semester lain '
  + 'bila tersedia.';
export const PESAN_KOSONG = 'Belum ada mapel kelas dengan pengampu aktif pada pilihan ini.';

export const adaTp = (pengampu) => pengampu?.jumlah_tp > 0;

/** Ada minimal satu TP pada salah satu pengampu; tanpa itu tidak ada daftar TP yang dapat dibuka. */
export const offeringAdaTp = (offering) => offering.pengampu.some(adaTp);

/** "2 dari 4 (50%)"; tanpa TP: "Belum ada TP" (bukan 0%). */
export function teksTercakup(pengampu) {
  if (!adaTp(pengampu)) return BELUM_ADA_TP;
  const persen = typeof pengampu.persentase === 'number' ? ` (${pengampu.persentase}%)` : '';
  return `${pengampu.tercakup} dari ${pengampu.jumlah_tp}${persen}`;
}

export const judulOffering = (offering) => [offering?.kelas?.nama, offering?.mapel?.nama].filter(Boolean).join(' · ');

const tanggal = (nilai) => formatTanggal(nilai, { denganHari: false });

/** Riwayat satu TP di jurnal: banyak pertemuan beserta tanggal pertama dan terakhir. */
export function teksPertemuanTp(tp) {
  if (!tp.jumlah_pertemuan) return 'Belum ada di jurnal';
  const rentang = tp.pertama === tp.terakhir ? tanggal(tp.pertama) : `${tanggal(tp.pertama)} sampai ${tanggal(tp.terakhir)}`;
  return `${tp.jumlah_pertemuan} pertemuan, ${rentang}`;
}
