// Lencana "Permintaan Buka Kunci" di sidebar Waka: jumlah permintaan yang menunggu pada semester aktif. Dua permintaan tetap
// (daftar semester, lalu antrean sebanyak satu baris untuk `meta.total`), berapa pun isi antreannya.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import isTokenExpired from 'src/utils/isTokenExpired';
import { canAccessPortal } from 'src/portals/registry';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import { WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { opsiSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import {
  KUNCI_ANTREAN, ambilAntrean, paramsAntrean,
} from 'src/apps/waka-kurikulum/perangkat-ajar/PermintaanBukaKunci/antreanBukaKunci.js';
import { AKAR_WAKA } from '../../theme/admin/rute.js';

export const HREF_BUKA_KUNCI = `${AKAR_WAKA}/perangkat-ajar/permintaan-buka-kunci`;
const TANPA = Object.freeze({});

export default function useHitunganWaka() {
  const user = useSelector((state) => state.user);
  // Kerangka terpasang sebelum ProtectedRoute: token kedaluwarsa tidak boleh memicu permintaan.
  const aktif = Boolean(user?.accessToken) && !isTokenExpired(user.accessToken) && !sesiPresensiSaja(user.accessToken)
    && canAccessPortal(user, 'waka-kurikulum');
  const semester = useQuery({ ...opsiSemester(WAKA_API), enabled: aktif });
  const semesterId = semester.data?.find((s) => s.is_aktif)?.id ?? null;
  // Berawalan KUNCI_ANTREAN: keputusan di halaman antrean ikut menyegarkan lencana.
  const antrean = useQuery({
    queryKey: [KUNCI_ANTREAN, semesterId, 'jumlah'],
    queryFn: () => ambilAntrean(axiosInstance, paramsAntrean({ semesterId, page: 0, rowsPerPage: 1 })),
    enabled: aktif && Boolean(semesterId),
    // Gagal (termasuk server lama tanpa rutenya) hanya berarti tanpa lencana.
    retry: false,
    staleTime: 60_000,
  });
  const jumlah = antrean.data?.total;
  return jumlah > 0 ? { [HREF_BUKA_KUNCI]: jumlah } : TANPA;
}
