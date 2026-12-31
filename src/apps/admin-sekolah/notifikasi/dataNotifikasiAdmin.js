// Kotak masuk web admin sekolah (GET /admin-sekolah/notifikasi): rute, teks keadaan, dan tautan ke halaman web. Tanpa
// React, jadi aman dipakai uji node. Tujuan dibaca dari `tujuan` = { halaman, id, tanggal }; tiap isian selain `halaman`
// boleh null.
import { AKAR_ADMIN, RUTE_GURU_PENGGANTI, RUTE_PENGUMUMAN } from '../../../theme/admin/rute.js';

export const API_NOTIFIKASI_ADMIN = '/api/v1/admin-sekolah/notifikasi';
export const KUNCI_NOTIFIKASI_ADMIN = 'admin-notifikasi';

// `menunggu` (dan nilai lain) tidak diberi teks: barisnya masih perlu tindakan.
const TEKS_KEADAAN = new Map([['ditangani', 'Sudah ditangani'], ['lewat', 'Sudah lewat']]);
export const teksKeadaan = (butir) => TEKS_KEADAAN.get(butir?.keadaan) ?? null;

// Hanya huruf, angka, dan tanda hubung yang masuk alamat: tidak bisa berpindah path atau menambah kueri.
export const idSah = (nilai) => (/^[A-Za-z0-9-]+$/.test(String(nilai ?? '')) ? String(nilai) : null);

/** `YYYY-MM-DD` yang benar-benar ada di kalender, atau null. */
export const tanggalSah = (nilai) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(nilai ?? ''))) return null;
  const waktu = new Date(`${nilai}T00:00:00Z`);
  return !Number.isNaN(waktu.getTime()) && waktu.toISOString().startsWith(nilai) ? nilai : null;
};

const TUJUAN = new Map([
  ['izin_murid', () => `${AKAR_ADMIN}/perizinan-siswa`],
  // Pengajuan yang lewat (dibatalkan atau dihapus pemohon) tidak punya rincian lagi: daftarnya.
  ['izin_pegawai', ({ id }, { keadaan }) => {
    const daftar = `${AKAR_ADMIN}/perizinan-pegawai`;
    return idSah(id) && keadaan !== 'lewat' ? `${daftar}/edit/${idSah(id)}` : daftar;
  }],
  ['penggantian', ({ tanggal }) => (
    tanggalSah(tanggal) ? `${RUTE_GURU_PENGGANTI}?tanggal=${tanggal}` : RUTE_GURU_PENGGANTI
  )],
  ['salin_sas', () => `${AKAR_ADMIN}/salin-sas`],
  ['pengumuman', ({ id }) => (idSah(id) ? `${RUTE_PENGUMUMAN}?rincian=${idSah(id)}` : RUTE_PENGUMUMAN)],
  ['semester', () => `${AKAR_ADMIN}/semester-ajaran`],
]);

/** Halaman web tujuan satu butir, atau null bila `tujuan` tidak ada atau halamannya tidak dikenal. */
export const tautanNotifikasiAdmin = (butir) => TUJUAN.get(butir?.tujuan?.halaman)?.(butir.tujuan, butir) ?? null;
