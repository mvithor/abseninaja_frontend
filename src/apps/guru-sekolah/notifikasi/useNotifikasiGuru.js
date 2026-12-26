// Kueri kotak masuk pegawai web (lihat apps/notifikasi/buatHookNotifikasi.js).
import { useSelector } from 'react-redux';
import isTokenExpired from 'src/utils/isTokenExpired';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import buatHookNotifikasi from 'src/apps/notifikasi/buatHookNotifikasi';
import { API_NOTIFIKASI, KUNCI_NOTIFIKASI } from './dataNotifikasi';

// Sesi presensi terbatas dan token kedaluwarsa tidak boleh memanggil rute ini.
const useSesiNotifikasi = () => {
  const user = useSelector((state) => state.user);
  const aktif = Boolean(user?.accessToken) && !isTokenExpired(user.accessToken) && !sesiPresensiSaja(user.accessToken);
  return { aktif, lingkup: [user?.userId, user?.sekolahId] };
};

export const HOOK_NOTIFIKASI_GURU = buatHookNotifikasi({ api: API_NOTIFIKASI, kunci: KUNCI_NOTIFIKASI, useSesi: useSesiNotifikasi });

export const {
  useJumlahBelumDibaca, useDaftarNotifikasi, usePanelNotifikasi, useTandaiNotifikasi,
} = HOOK_NOTIFIKASI_GURU;
