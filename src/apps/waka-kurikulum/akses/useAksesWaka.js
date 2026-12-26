// Status dukungan server untuk akun Waka. Akun tanpa portal Waka tidak memicu kueri apa pun (`useQueries` kosong).
import { useSelector } from 'react-redux';
import { useQueries } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import isTokenExpired from '../../../utils/isTokenExpired.js';
import { canAccessPortal } from '../../../portals/registry.js';
import { PORTAL_WAKA } from '../../../portals/aksesLayar.js';
import { sesiPresensiSaja } from '../../presensi-pegawai/sesiPresensi.js';
import { FITUR_AKSES_WAKA, FITUR_SEMESTER_WAKA, opsiAksesWaka, opsiJurusanAktif } from './aksesWaka.js';

/**
 * `{ didukung, semesterSusun, jurusan, memeriksa, galat, luring, ulang }`. `semesterSusun` = server menerima `semester_id`;
 * `jurusan` = fitur jurusan sekolah aktif.
 */
export default function useAksesWaka() {
  const user = useSelector((state) => state.user);
  // Kerangka terpasang sebelum ProtectedRoute: token kedaluwarsa tidak boleh memicu permintaan.
  const aktif = canAccessPortal(user, PORTAL_WAKA) && Boolean(user?.accessToken)
    && !isTokenExpired(user.accessToken) && !sesiPresensiSaja(user.accessToken);
  const [akses] = useQueries({ queries: aktif ? [opsiAksesWaka(axiosInstance, user.userId)] : [] });
  const fitur = akses?.data ?? [];
  const didukung = fitur.includes(FITUR_AKSES_WAKA);
  const [jurusan] = useQueries({ queries: didukung ? [opsiJurusanAktif(axiosInstance)] : [] });

  return {
    didukung,
    semesterSusun: didukung && fitur.includes(FITUR_SEMESTER_WAKA),
    jurusan: Boolean(jurusan?.data?.enabled),
    memeriksa: aktif && Boolean(akses?.isPending),
    galat: Boolean(akses?.isError),
    // Tanpa jaringan pemeriksaannya ditahan, bukan gagal.
    luring: akses?.fetchStatus === 'paused' && !akses.data,
    ulang: () => akses?.refetch(),
  };
}
