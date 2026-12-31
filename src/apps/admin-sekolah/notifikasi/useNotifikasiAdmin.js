// Kueri kotak masuk admin sekolah: pola yang sama dengan kotak masuk pegawai, di rute dan cache sendiri.
import { useSelector } from 'react-redux';
import { sesiAdminAktif } from 'src/apps/admin-sekolah/opsiDaftarIzin';
import buatHookNotifikasi from 'src/apps/notifikasi/buatHookNotifikasi';
import { API_NOTIFIKASI_ADMIN, KUNCI_NOTIFIKASI_ADMIN } from './dataNotifikasiAdmin';

// Hanya admin sekolah dengan sesi yang masih berlaku yang boleh memanggil rute ini.
const useSesiAdmin = () => {
  const user = useSelector((state) => state.user);
  return { aktif: sesiAdminAktif(user), lingkup: [user?.userId, user?.sekolahId] };
};

export const HOOK_NOTIFIKASI_ADMIN = buatHookNotifikasi({
  api: API_NOTIFIKASI_ADMIN, kunci: KUNCI_NOTIFIKASI_ADMIN, useSesi: useSesiAdmin, tahanDaftar: true,
});
