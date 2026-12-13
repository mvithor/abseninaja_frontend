// Semua kueri dasbor admin di satu tempat: satu permintaan per sumber, dipakai bersama oleh blok yang membutuhkannya.
// Tidak ada permintaan per baris, per kelas, atau per hari.
import { useSelector } from 'react-redux';
import axiosInstance from 'src/utils/axiosInstance';
import { opsiDaftarIzin, sesiAdminAktif } from '../opsiDaftarIzin.js';
import { ambilAtauBelumTersedia, galatBentuk, selangPenyegaran, ulangiMuat } from './sumber/muat.js';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { tanggalDiZona } from './aturan/waktu.js';
import { useSekarang } from './umum/layar.js';
import { JALUR_SESI, petakanSesi } from './sumber/sesi.js';
import { ambilRingkasan } from './sumber/ringkasan.js';
import { ambilPeta } from './sumber/peta.js';
import { ambilKehadiran } from './sumber/statistik.js';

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
  queryFn,
  staleTime: SEGAR_MS,
  refetchInterval: (kueri) => selangPenyegaran(kueri.state.data, kueri.state.error),
  retry: false,
});

export const kueriSesi = (hariIni) => segar(['dasbor', 'sesi', hariIni], () => ambilAtauBelumTersedia(axiosInstance, JALUR_SESI, (badan) => {
  if (!Array.isArray(badan?.data)) throw galatBentuk();
  return { tanggal: badan.meta?.tanggal ?? null, daftar: petakanSesi(badan.data) };
}));
export const kueriRingkasan = (hariIni) => segar(['dasbor', 'ringkasan', hariIni], () => ambilRingkasan(axiosInstance));
export const kueriKehadiran = (hariIni) => segar(['dasbor', 'kehadiran', hariIni], () => ambilKehadiran(axiosInstance));
export const kueriPeta = (hariIni) => ({
  queryKey: ['dasbor', 'peta', hariIni], queryFn: () => ambilPeta(axiosInstance), staleTime: 300_000, retry: ulangiMuat,
});

/** Yang berubah sesudah keputusan izin; pemulihan absensi juga dapat mengubah keterisian sesi. */
export const KUNCI_ANGKA = Object.freeze([['dasbor', 'ringkasan'], ['dasbor', 'kehadiran'], ['dasbor', 'peta'], ['dasbor', 'sesi']]);
