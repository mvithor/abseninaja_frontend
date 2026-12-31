// Penanda libur kalender: satu permintaan per bulan yang dibuka, disimpan per akun dan sekolah. Kunci berawalan sama
// dengan halaman Agenda Akademik, jadi perubahan agenda di sana ikut menyegarkan penanda ini.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../../utils/axiosInstance.js';
import { ambilKalender, kunciKalenderAdmin, ulangiMuat } from '../../../agenda-akademik/apiAgendaAkademik.js';
import { rentangBulan } from '../../../agenda-akademik/aturanAgenda.js';
import { sesiAdminAktif } from '../../opsiDaftarIzin.js';

const LIMA_MENIT = 5 * 60_000;

/** @param {string} bulan 'YYYY-MM'. Data: `{ hari, peringatan }`. */
export function useLiburBulan(bulan) {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const aktif = useSelector((state) => sesiAdminAktif(state.user));
  return useQuery({
    queryKey: kunciKalenderAdmin(userId, 'sesi-mengajar', sekolahId, bulan),
    queryFn: () => ambilKalender(axiosInstance, rentangBulan(bulan)),
    enabled: aktif,
    staleTime: LIMA_MENIT,
    retry: ulangiMuat,
  });
}
