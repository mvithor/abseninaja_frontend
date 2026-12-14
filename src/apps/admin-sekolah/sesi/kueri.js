// Hook halaman Sesi Mengajar. Opsi kueri, kunci per akun dan sekolah, serta penyegarannya ada di api.js.
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import { sesiAdminAktif } from '../opsiDaftarIzin.js';
import { tanggalDiZona } from '../dasbor/aturan/waktu.js';
import { useSekarang } from '../dasbor/umum/layar.js';
import { opsiDaftarSesi, opsiIngatkan, opsiRincianSesi } from './api.js';

const useAkun = () => ({
  userId: useSelector((state) => state.user?.userId),
  sekolahId: useSelector((state) => state.user?.sekolahId),
  aktif: useSelector((state) => sesiAdminAktif(state.user)),
});

/** Tanggal hari ini menurut zona sekolah; berganti sendiri pada tengah malam. */
export const useHariSekolah = () => tanggalDiZona(useSchoolTimezone(), useSekarang());

/** Hasil `useQuery` dengan data `{ daftar, meta }`. `tanggal` null = hari ini. */
export function useDaftarSesi(tanggal) {
  const akun = useAkun();
  const hariSekolah = useHariSekolah();
  return useQuery(opsiDaftarSesi(axiosInstance, { ...akun, tanggal, hariSekolah }));
}

/** Hasil `useQuery` dengan data `{ rincian, meta }`; tidak meminta apa pun selama `sesiId` kosong. */
export function useRincianSesi(sesiId, tanggal) {
  const akun = useAkun();
  const hariSekolah = useHariSekolah();
  return useQuery(opsiRincianSesi(axiosInstance, { ...akun, sesiId, tanggal, hariSekolah }));
}

/** Mutasi pengingat; `mutate(sesi)`. `pendengar`: `{ saatBerhasil, saatGagal }` (lihat api.js). */
export function useIngatkan(pendengar) {
  const akun = useAkun();
  const queryClient = useQueryClient();
  return useMutation(jagaMutasiSesi(opsiIngatkan(axiosInstance, queryClient, { ...akun, ...pendengar })));
}
