// Status piket hari ini. Satu kueri dipakai bersama menu dan halaman Piket; tanpa polling. Galat (juga server lama
// tanpa rute ini) hanya menyembunyikan menu Piket.
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniDiZona } from '../../agenda-akademik/aturanAgenda.js';
import { ambilStatusPiket, kunciPiket } from './apiPiket.js';
import { hormatiJeda } from './jedaPiket.js';

export default function useStatusPiket({ aktif = true } = {}) {
  const userId = useSelector((state) => state.user?.userId);
  const zona = useSchoolTimezone();
  return useQuery({
    queryKey: kunciPiket.status(userId, hariIniDiZona(zona)),
    queryFn: hormatiJeda('baca', () => ambilStatusPiket(axiosInstance)),
    enabled: aktif,
    retry: false,
    staleTime: 5 * 60 * 1000,
    // Galat tidak boleh diulang tiap kali jendela difokuskan atau jaringan tersambung lagi.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
