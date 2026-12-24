// Kalimat galat halaman Sesi Mengajar, untuk memuat (dua rute GET) dan untuk pengingat. Tanpa React.
import { PESAN_LAYANAN_BELUM_TERSEDIA } from '../../../utils/hasilTidakPasti.js';
import { PESAN_SEMESTER_KOSONG, adalahTanpaSemesterAktif } from '../../../utils/semesterKosong.js';
import { namaTanpaGelar } from './aturan.js';
import { jamBerzona } from './waktu.js';

/**
 * ' dalam 20 menit' dari header Retry-After (detik); '' bila server tidak memberinya. Dibaca mentah:
 * `bacaRetryAfterDetik` menjepit 30 detik, sedangkan jeda pengingat bisa 30 menit atau lebih.
 */
function tunggu(respons) {
  const detik = Math.ceil(Number(respons.headers?.['retry-after']));
  if (!(detik > 0)) return '';
  if (detik < 60) return ` dalam ${detik} detik`;
  return detik < 3600 ? ` dalam ${Math.ceil(detik / 60)} menit` : ` dalam ${Math.ceil(detik / 3600)} jam`;
}

/** `{ pesan, status, bisaUlang, belumTersedia, tanpaSemester }` */
export function pesanGalatSesi(galat) {
  const respons = galat?.response;
  const status = respons?.status ?? null;
  const hasil = (pesan, lain) => ({ pesan, status, bisaUlang: false, belumTersedia: false, tanpaSemester: false, ...lain });

  if (adalahTanpaSemesterAktif(galat)) return hasil(PESAN_SEMESTER_KOSONG, { tanpaSemester: true });
  if (galat?.bentukAsing) return hasil('Jawaban server tidak dikenali. Coba muat lagi.', { bisaUlang: true });
  if (!respons) return hasil('Koneksi terputus. Periksa jaringan lalu coba lagi.', { bisaUlang: true });
  if (status === 422) return hasil('Tanggal atau sesi yang diminta tidak sah. Kembali ke hari ini lalu coba lagi.');
  if (status === 404) {
    return respons.data?.kode
      ? hasil('Sesi ini tidak ada pada tanggal tersebut. Muat ulang daftar sesi.')
      : hasil(PESAN_LAYANAN_BELUM_TERSEDIA, { belumTersedia: true });
  }
  if (status === 429) return hasil(`Terlalu sering memuat. Coba lagi${tunggu(respons) || ' beberapa saat lagi'}.`, { bisaUlang: true });
  if (status === 403) return hasil('Akun ini tidak punya akses ke data sesi mengajar.');
  return hasil('Server sedang sibuk. Data tidak berubah. Coba lagi beberapa saat.', { bisaUlang: true });
}

const PESAN_KODE = Object.freeze({
  SUDAH_DIISI: 'Sesi ini sudah diisi guru.',
  BELUM_MULAI: 'Sesi ini belum mulai.',
  TIDAK_WAJIB: 'Sesi ini tidak wajib diisi hari ini.',
  GURU_NONAKTIF: 'Guru sesi ini nonaktif, jadi pengingat tidak dikirim.',
  GURU_BERHALANGAN: 'Guru sesi ini sedang izin atau sakit, jadi pengingat tidak dikirim.',
  SESI_DIGANTIKAN: 'Jam pelajaran ini sudah punya guru pengganti.',
  GURU_TANPA_AKUN: 'Guru ini belum punya akun aplikasi, jadi pengingat tidak bisa dikirim.',
  // Satu per sesi tiap 30 menit, juga batas harian per guru dan batas per jam per admin.
  TERLALU_SERING: 'Batas pengingat tercapai.',
  PENGINGAT_DIMATIKAN: 'Pengingat sedang dimatikan.',
  LAYANAN_SEMENTARA: 'Layanan pengingat sedang tidak tersedia. Coba lagi sebentar lagi.',
  ISIAN_TIDAK_SAH: 'Pengingat tidak bisa dikirim untuk sesi ini. Muat ulang daftar sesi.',
  TIDAK_DITEMUKAN: 'Sesi ini tidak ditemukan. Muat ulang daftar sesi.',
});

const BELUM_PASTI = Object.freeze({
  judul: 'Pengingat belum pasti terkirim',
  teks: 'Periksa koneksi, lalu muat ulang halaman sebelum mengirim lagi.',
});

/**
 * `{ judul, teks }` sesudah server memastikan pengingat diantrekan (belum tentu sudah sampai). Dipakai halaman Sesi dan
 * dasbor.
 */
export function pesanDiantrekan(zona, guru, bolehLagiPada) {
  const lagi = jamBerzona(zona, bolehLagiPada);
  return {
    judul: 'Pengingat diantrekan',
    teks: `Untuk ${guru ? namaTanpaGelar(guru.nama) : 'guru'}.${lagi ? ` Bisa diingatkan lagi ${lagi}.` : ''}`,
  };
}

/** `{ judul, teks }` untuk toast. */
export function pesanGalatIngatkan(galat) {
  const respons = galat?.response;
  if (!respons) return BELUM_PASTI;
  const { status, data } = respons;
  const kode = Object.hasOwn(PESAN_KODE, data?.kode) ? data.kode : null;
  if (kode === 'TERLALU_SERING' || status === 429) {
    return { judul: 'Batas pengingat tercapai', teks: `Pengingat bisa dikirim lagi${tunggu(respons) || ' nanti'}.` };
  }
  if (kode) return { judul: 'Pengingat tidak terkirim', teks: PESAN_KODE[kode] };
  if (status === 404) return { judul: 'Pengingat tidak terkirim', teks: 'Fitur pengingat belum tersedia.' };
  if (status >= 500) return BELUM_PASTI;
  return { judul: 'Pengingat tidak terkirim', teks: 'Pengingat belum dapat dikirim. Muat ulang daftar sesi.' };
}
