import { tanggalKeYMD } from '../forms/pemilih/formatPemilih.js';

// Tanggal bawaan dialog unduh laporan. Dibaca dari komponen lokal (bukan toISOString, yang memakai UTC
// dan membuat tanggal mundur satu hari di WIB, WITA, dan WIT).
export const today = (sekarang = new Date()) => tanggalKeYMD(sekarang);

export const awalBulanIni = (sekarang = new Date()) =>
  tanggalKeYMD(new Date(sekarang.getFullYear(), sekarang.getMonth(), 1));
