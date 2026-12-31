/**
 * Pratinjau kop. Kop tersimpan selalu memakai `kop.pratinjau` dari server; susunan di sini hanya untuk draf isian
 * yang belum disimpan dan menyalin `susunKop` backend komit 00a2eb2 (`src/identitas/aturan.js`).
 */

import { periksaBarisKop, periksaBidang } from './identitasSekolah.js';

const URUTAN_WILAYAH = Object.freeze(['kelurahan_desa', 'kecamatan', 'kabupaten_kota', 'provinsi']);
const BIDANG_KOP = Object.freeze(['alamat', 'kode_pos', 'telepon', 'email_sekolah', 'instansi_induk']);

export function susunKop(identitas) {
  if (identitas.kop_baris?.length) return [...identitas.kop_baris];
  const wilayah = URUTAN_WILAYAH.map((nama) => identitas.wilayah?.[nama]?.nama);
  const alamat = [identitas.alamat, ...wilayah, identitas.kode_pos].filter(Boolean).join(', ');
  const kontak = [
    identitas.telepon && `Telepon ${identitas.telepon}`,
    identitas.email_sekolah && `Surel ${identitas.email_sekolah}`,
  ].filter(Boolean).join(' | ');
  return [identitas.instansi_induk, String(identitas.nama ?? '').toUpperCase(), alamat, kontak].filter(Boolean);
}

const kopDariIsian = (nama, isian) => susunKop({
  nama,
  ...Object.fromEntries(BIDANG_KOP.map((bidang) => [bidang, periksaBidang(bidang, isian[bidang]).nilai])),
  wilayah: isian.wilayah,
  kop_baris: isian.kop_baris.filter((baris) => baris.trim() !== '').map((baris) => periksaBarisKop(baris).nilai),
});

/** Baris kop dari isian bila hasilnya berbeda dari isian awal; `null` bila tidak ada draf. */
export function drafKop(identitas, dasar, isian) {
  const draf = kopDariIsian(identitas.nama, isian);
  const awal = kopDariIsian(identitas.nama, dasar);
  return JSON.stringify(draf) === JSON.stringify(awal) ? null : draf;
}
