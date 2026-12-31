// Hook halaman Sesi Mengajar kepala sekolah; bentuk hasilnya sama dengan hook admin (lihat konteksPortal.js).
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useHariSekolah } from '../../admin-sekolah/sesi/kueri.js';
import { useArahkanBilaTerlarang } from '../usePenggunaKepsek.js';
import {
  kunciRincianSesiKepsek, opsiDaftarSesiKepsek, opsiRincianSesiKepsek, sesiKepsekAktif,
} from './apiSesiKepsek.js';

const useAkun = () => ({
  userId: useSelector((state) => state.user?.userId),
  sekolahId: useSelector((state) => state.user?.sekolahId),
  aktif: useSelector((state) => sesiKepsekAktif(state.user)),
});

/** Seperti halaman kepala sekolah lain, 403 membuang cache privat lalu menuju halaman terlarang. */
export function useDaftarSesiKepsek(tanggal) {
  const akun = useAkun();
  const hariSekolah = useHariSekolah();
  const kueri = useQuery(opsiDaftarSesiKepsek(axiosInstance, { ...akun, tanggal, hariSekolah }));
  useArahkanBilaTerlarang(kueri.error);
  return kueri;
}

export function useRincianSesiKepsek(sesiId, tanggal) {
  const akun = useAkun();
  const hariSekolah = useHariSekolah();
  const kueri = useQuery(opsiRincianSesiKepsek(axiosInstance, { ...akun, sesiId, tanggal, hariSekolah }));
  useArahkanBilaTerlarang(kueri.error);
  return kueri;
}

/** Akses daftar ditutup: rincian yang sudah diunduh (nama murid, jurnal) ikut dibuang. */
export function useBuangRincianKepsek(ditolak) {
  const { userId, sekolahId } = useAkun();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (ditolak) queryClient.removeQueries({ queryKey: kunciRincianSesiKepsek(userId, sekolahId) });
  }, [ditolak, queryClient, userId, sekolahId]);
}

// Belum ada rute kepala sekolah yang menyatakan tanggal libur per bulan, jadi kalendernya tanpa penanda libur.
const TANPA_LIBUR = Object.freeze({ data: undefined, isError: false });
export const useTanpaPenandaLibur = () => TANPA_LIBUR;
