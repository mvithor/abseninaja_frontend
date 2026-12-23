// Profil orang tua: pilihan isian, apa yang berubah, dan apa yang dikirim ke PUT /akun/update.
import { BATAS_SANDI } from '../../auth/sandi.js';

/** Nilai enum `wali_siswa.hubungan` di backend; isian bebas di luar daftar ini ditolak basis data. */
export const HUBUNGAN = [['Ayah', 'Ayah'], ['Ibu', 'Ibu'], ['Kakak', 'Kakak'], ['Paman', 'Paman'], ['Bibi', 'Bibi'], ['wali_lainnya', 'Wali lainnya']];

export const PEKERJAAN = ['Ibu rumah tangga', 'Petani', 'Buruh harian', 'Pedagang', 'Wiraswasta', 'Karyawan swasta', 'PNS', 'Guru', 'Sopir', 'Nelayan', 'Tidak bekerja'];

export const ISIAN = ['nama_wali', 'hubungan', 'pekerjaan', 'nomor_telepon', 'alamat'];
/** Isian yang tercatat per tautan anak (nama ada di akun). */
export const KONTAK = ISIAN.slice(1);
export const LABEL = {
  nama_wali: 'Nama lengkap', hubungan: 'Hubungan dengan anak', pekerjaan: 'Pekerjaan', nomor_telepon: 'Nomor telepon', alamat: 'Alamat',
};

export const labelHubungan = (v) => HUBUNGAN.find(([k]) => k === v)?.[1] || v || '';

/** Pilihan daftar yang sama tanpa memandang besar huruf (server merapikan "PNS" menjadi "Pns"). */
export const opsiPekerjaan = (v) => PEKERJAAN.find((p) => p.toLowerCase() === String(v || '').trim().toLowerCase()) || null;

export const isianAwal = (akun) => Object.fromEntries(ISIAN.map((k) => [k, akun?.[k] || '']));

/** Hanya isian yang berubah yang dikirim; email tidak pernah dikirim (PRD §7.2). */
export const berubah = (akun, isi) => ISIAN.filter((k) => isi[k].trim() !== (akun[k] || ''));

export const susunKiriman = (isi, kunci, foto) => {
  const fd = new FormData();
  kunci.forEach((k) => fd.append(k, isi[k].trim()));
  if (foto) fd.append('foto_profil', foto);
  return fd;
};

/** Nomor hanya diperiksa bila diubah, supaya nomor lama yang tidak baku tidak menahan isian lain. */
export const galatIsian = (akun, isi) => {
  const galat = {};
  if (!isi.nama_wali.trim()) galat.nama_wali = 'Nama wajib diisi.';
  const nomor = isi.nomor_telepon.trim();
  if (nomor && nomor !== (akun.nomor_telepon || '') && !/^(\+62|62|0)\d{8,13}$/.test(nomor.replace(/[\s-]/g, ''))) {
    galat.nomor_telepon = 'Tulis nomor yang benar, contoh 081234567890.';
  }
  return galat;
};

export const belumDiisi = (akun) => ['pekerjaan', 'nomor_telepon', 'alamat'].filter((k) => !String(akun?.[k] || '').trim());

/** Tautan anak lain milik wali utama, selain yang sudah ditulis server. */
export const anakLain = (daftar, siswaId) => (daftar || []).filter((r) => r.is_wali_utama && r.siswa_id !== siswaId);

/** Daftar periksa sandi baru; aturan penentunya tetap `validasiGantiBiasa` dan server. */
export const syaratSandi = ({ sandiBaru, konfirmasi }) => [
  [`Minimal ${BATAS_SANDI.MIN} karakter`, sandiBaru.length >= BATAS_SANDI.MIN],
  ['Memuat huruf dan angka', /\p{L}/u.test(sandiBaru) && /\d/.test(sandiBaru)],
  ['Ulangan sandi sama', Boolean(sandiBaru) && sandiBaru === konfirmasi],
];
