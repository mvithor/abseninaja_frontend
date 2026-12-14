// Semua kueri dasbor admin di satu tempat: satu permintaan per sumber, dipakai bersama oleh blok yang membutuhkannya.
// Tidak ada permintaan per baris, per kelas, atau per hari.
import { useSelector } from 'react-redux';
import axiosInstance from 'src/utils/axiosInstance';
import { opsiDaftarIzin, sesiAdminAktif } from '../opsiDaftarIzin.js';
import { SELANG_SEGAR_MS, ambilAtauBelumTersedia, galatBentuk, hormati429, selangPenyegaran, ulangiMuat } from './sumber/muat.js';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { tanggalDiZona } from './aturan/waktu.js';
import { useSekarang } from './umum/layar.js';
import { JALUR_SESI, petakanSesi } from './sumber/sesi.js';
import { ambilJamPulang, ambilRingkasan } from './sumber/ringkasan.js';
import { ambilPeta } from './sumber/peta.js';
import { ambilKehadiran } from './sumber/statistik.js';
import { ambilPenyiapan } from './sumber/penyiapan.js';

const SEGAR_MS = 30_000;

/** Definisi yang sama dengan hitungan di sidebar (useHitunganIzin), jadi keduanya berbagi satu permintaan. */
export const kueriIzin = (jenis, aktif) => opsiDaftarIzin(axiosInstance, jenis, aktif);
export const useSesiAdminAktif = () => useSelector((state) => sesiAdminAktif(state.user));

/** Tanggal hari ini menurut zona sekolah; berganti sendiri pada tengah malam. */
export const useHariSekolah = () => tanggalDiZona(useSchoolTimezone(), useSekarang());

// Tanggal sekolah ikut kunci: pergantian hari memulai data baru, bukan menampilkan angka kemarin sebagai "hari ini".
// Tanpa ulang otomatis: penyegaran berkala adalah pengulangannya.
const segar = (queryKey, queryFn) => ({
  queryKey,
  queryFn: hormati429(queryKey.slice(0, 2).join(':'), queryFn),
  staleTime: SEGAR_MS,
  refetchInterval: (kueri) => selangPenyegaran(kueri.state.data, kueri.state.error),
  retry: false,
});

export const kueriSesi = (hariIni) => segar(['dasbor', 'sesi', hariIni], () => ambilAtauBelumTersedia(axiosInstance, JALUR_SESI, (badan) => {
  if (!Array.isArray(badan?.data)) throw galatBentuk();
  return { tanggal: badan.meta?.tanggal ?? null, daftar: petakanSesi(badan.data) };
}));
export const kueriRingkasan = (hariIni) => segar(['dasbor', 'ringkasan', hariIni], () => ambilRingkasan(axiosInstance));
/** Jam pulang untuk menentukan apakah hari sudah selesai: satu permintaan, dibaca ulang setiap kembali ke dasbor. */
export const kueriJamPulang = {
  queryKey: ['dasbor', 'jam-pulang'],
  queryFn: hormati429('dasbor:jam-pulang', () => ambilJamPulang(axiosInstance)),
  staleTime: 0,
  refetchOnMount: 'always',
  retry: false,
};
export const kueriKehadiran = (hariIni) => segar(['dasbor', 'kehadiran', hariIni], () => ambilKehadiran(axiosInstance));
/** Status penyiapan: ditanya ulang setiap kali kembali ke dasbor, tanpa penyegaran berkala. */
export const kueriPenyiapan = {
  queryKey: ['dasbor', 'penyiapan'],
  queryFn: hormati429('dasbor:penyiapan', () => ambilPenyiapan(axiosInstance)),
  staleTime: 0,
  refetchOnMount: 'always',
  retry: false,
};

/** Jumlah murid ('siswa'), kelas, atau guru untuk kepala halaman dan keadaan sekolah. */
export const jumlahSekolah = (jenis) => ({
  queryKey: [`jumlah${jenis.charAt(0).toUpperCase()}${jenis.slice(1)}`],
  queryFn: async () => (await axiosInstance.get(`/api/v1/admin-sekolah/statistik/${jenis}`)).data.data,
  staleTime: 300_000,
});

export const kueriPeta = (hariIni) => ({
  queryKey: ['dasbor', 'peta', hariIni],
  queryFn: hormati429('dasbor:peta', () => ambilPeta(axiosInstance)),
  staleTime: 300_000,
  retry: ulangiMuat,
  // Jawaban untuk hari lain (server belum berganti hari) ditanya lagi tiap menit.
  refetchInterval: (kueri) => (kueri.state.data?.tanggal && kueri.state.data.tanggal !== hariIni ? SELANG_SEGAR_MS : false),
});

export { KUNCI_ANGKA } from '../kunciAngkaDasbor.js';
