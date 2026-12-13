// Semua kueri dasbor admin di satu tempat: satu permintaan per sumber, dipakai bersama oleh blok yang membutuhkannya.
// Tidak ada permintaan per baris, per kelas, atau per hari.
import axiosInstance from 'src/utils/axiosInstance';
import { adalahBelumTersedia, ambilAtauBelumTersedia, galatBentuk, ulangiMuat } from './sumber/muat.js';
import { JENIS_IZIN } from './sumber/izin.js';
import { JALUR_SESI, petakanSesi } from './sumber/sesi.js';
import { ambilRingkasan } from './sumber/ringkasan.js';
import { ambilPeta } from './sumber/peta.js';
import { ambilKehadiran } from './sumber/statistik.js';

const SEGAR_MS = 30_000;
const SEGARKAN_MS = 60_000;

/** Kunci dan bentuk data sama dengan hitungan di sidebar (useHitunganIzin), jadi keduanya berbagi satu permintaan. */
export const kueriIzin = (jenis) => ({
  queryKey: [JENIS_IZIN[jenis].kunci],
  queryFn: async () => {
    const res = await axiosInstance.get(JENIS_IZIN[jenis].daftar);
    return Array.isArray(res.data.data) ? res.data.data : [];
  },
  staleTime: SEGAR_MS,
});

// Endpoint yang belum terpasang tidak ditanya ulang tiap menit.
const segar = (queryKey, queryFn) => ({
  queryKey,
  queryFn,
  staleTime: SEGAR_MS,
  refetchInterval: (kueri) => (adalahBelumTersedia(kueri.state.data) ? false : SEGARKAN_MS),
  retry: ulangiMuat,
});

export const kueriSesi = () => segar(['dasbor', 'sesi'], () => ambilAtauBelumTersedia(axiosInstance, JALUR_SESI, (badan) => {
  if (!Array.isArray(badan?.data)) throw galatBentuk();
  return petakanSesi(badan.data);
}));
export const kueriRingkasan = () => segar(['dasbor', 'ringkasan'], () => ambilRingkasan(axiosInstance));
export const kueriKehadiran = () => segar(['dasbor', 'kehadiran'], () => ambilKehadiran(axiosInstance));
export const kueriPeta = () => ({
  queryKey: ['dasbor', 'peta'], queryFn: () => ambilPeta(axiosInstance), staleTime: 300_000, retry: ulangiMuat,
});

/** Angka yang berubah sesudah keputusan izin. */
export const KUNCI_ANGKA = Object.freeze([['dasbor', 'ringkasan'], ['dasbor', 'kehadiran'], ['dasbor', 'peta']]);
