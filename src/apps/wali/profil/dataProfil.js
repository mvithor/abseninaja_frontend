// Profil orang tua: pilihan isian, apa yang berubah, dan apa yang dikirim ke PUT /akun/update.
import { BATAS_SANDI } from '../../auth/sandi.js';

/** Nilai enum `wali_siswa.hubungan` di backend; isian bebas di luar daftar ini ditolak basis data. */
export const HUBUNGAN = [['Ayah', 'Ayah'], ['Ibu', 'Ibu'], ['Kakak', 'Kakak'], ['Paman', 'Paman'], ['Bibi', 'Bibi'], ['wali_lainnya', 'Wali lainnya']];

export const PEKERJAAN = ['Ibu rumah tangga', 'Petani', 'Buruh harian', 'Pedagang', 'Wiraswasta', 'Karyawan swasta', 'PNS', 'Guru', 'Sopir', 'Nelayan', 'Tidak bekerja'];

export const ISIAN = ['nama_wali', 'hubungan', 'pekerjaan', 'nomor_telepon', 'alamat'];
/** Isian yang boleh ikut ditulis ke anak lain. Hubungan tidak termasuk: orang yang sama bisa Ayah bagi satu anak, Paman bagi yang lain. */
const SALIN = ['pekerjaan', 'nomor_telepon', 'alamat'];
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

/** Isian berubah yang disalin ke anak lain; isian kosong tidak pernah disalin, supaya tidak menghapus data anak itu. */
export const disalin = (isi, kunci) => kunci.filter((k) => SALIN.includes(k) && isi[k].trim());

/** Nomor hanya diperiksa bila diubah, supaya nomor lama yang tidak baku tidak menahan isian lain. */
export const galatIsian = (akun, isi, { pekerjaanLain = false } = {}) => {
  const galat = {};
  if (!isi.nama_wali.trim()) galat.nama_wali = 'Nama wajib diisi.';
  if (pekerjaanLain && !isi.pekerjaan.trim()) galat.pekerjaan = 'Tulis pekerjaannya, atau pilih jawaban lain.';
  const nomor = isi.nomor_telepon.trim();
  if (!nomor && String(akun.nomor_telepon || '').trim()) galat.nomor_telepon = 'Nomor telepon tidak boleh dikosongkan.';
  if (nomor && nomor !== (akun.nomor_telepon || '') && !/^(\+62|62|0)\d{8,13}$/.test(nomor.replace(/[\s-]/g, ''))) {
    galat.nomor_telepon = 'Tulis nomor yang benar, contoh 081234567890.';
  }
  return galat;
};

export const belumDiisi = (akun) => ['pekerjaan', 'nomor_telepon', 'alamat'].filter((k) => !String(akun?.[k] || '').trim());

/** Tautan anak lain milik wali utama, selain yang sudah ditulis server. */
export const anakLain = (daftar, siswaId) => (daftar || []).filter((r) => r.is_wali_utama && r.siswa_id !== siswaId);

/**
 * Semua anak terhubung untuk kartu "Anak". `/akun` hanya memuat tautan di sekolah token, jadi anak di sekolah lain diambil
 * dari `profile/nama-anak`; anak itu tanpa `tautan` (hubungan dan status wali utamanya tidak diketahui).
 */
export const gabungAnak = (namaAnak, akun) => {
  const peta = new Map((namaAnak || []).filter((a) => a?.siswa_id)
    .map((a) => [a.siswa_id, { siswa_id: a.siswa_id, nama_siswa: a.nama_siswa, sekolah: a.nama_sekolah, tautan: null }]));
  (akun || []).forEach((r) => {
    const ada = peta.get(r.siswa_id);
    peta.set(r.siswa_id, { ...ada, siswa_id: r.siswa_id, nama_siswa: r.nama_siswa || ada?.nama_siswa, tautan: r });
  });
  return [...peta.values()];
};

/** Daftar periksa sandi baru; aturan penentunya tetap `validasiGantiBiasa` dan server. */
export const syaratSandi = ({ sandiBaru, konfirmasi }) => [
  [`Minimal ${BATAS_SANDI.MIN} karakter`, sandiBaru.length >= BATAS_SANDI.MIN],
  ['Memuat huruf dan angka', /\p{L}/u.test(sandiBaru) && /\d/.test(sandiBaru)],
  ['Ulangan sandi sama', Boolean(sandiBaru) && sandiBaru === konfirmasi],
];
