// Hook halaman Sesi Mengajar untuk portal Waka: rute dan opsi kueri yang sama dengan admin sekolah. Yang berbeda hanya
// syarat akunnya, karena hook admin (`sesiAdminAktif`) menolak akun pegawai.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import isTokenExpired from '../../../utils/isTokenExpired.js';
import { canAccessPortal } from '../../../portals/registry.js';
import { PORTAL_WAKA } from '../../../portals/aksesLayar.js';
import { opsiDaftarSesi, opsiRincianSesi } from '../../admin-sekolah/sesi/api.js';
import { useHariSekolah } from '../../admin-sekolah/sesi/kueri.js';
import { ambilKalender, kunciKalenderAdmin, ulangiMuat } from '../../agenda-akademik/apiAgendaAkademik.js';
import { rentangBulan } from '../../agenda-akademik/aturanAgenda.js';

export const sesiWakaAktif = (user) => Boolean(
  canAccessPortal(user, PORTAL_WAKA) && user?.accessToken && !isTokenExpired(user.accessToken),
);

const useAkun = () => ({
  userId: useSelector((state) => state.user?.userId),
  sekolahId: useSelector((state) => state.user?.sekolahId),
  aktif: useSelector((state) => sesiWakaAktif(state.user)),
});

export function useDaftarSesiWaka(tanggal) {
  const akun = useAkun();
  const hariSekolah = useHariSekolah();
  return useQuery(opsiDaftarSesi(axiosInstance, { ...akun, tanggal, hariSekolah }));
}

export function useRincianSesiWaka(sesiId, tanggal) {
  const akun = useAkun();
  const hariSekolah = useHariSekolah();
  return useQuery(opsiRincianSesi(axiosInstance, { ...akun, sesiId, tanggal, hariSekolah }));
}

/** Penanda libur kalender; kunci dan permintaannya sama dengan `useLiburBulan` admin. */
export function useLiburBulanWaka(bulan) {
  const { userId, sekolahId, aktif } = useAkun();
  return useQuery({
    queryKey: kunciKalenderAdmin(userId, 'sesi-mengajar', sekolahId, bulan),
    queryFn: () => ambilKalender(axiosInstance, rentangBulan(bulan)),
    enabled: aktif,
    staleTime: 5 * 60_000,
    retry: ulangiMuat,
  });
}
