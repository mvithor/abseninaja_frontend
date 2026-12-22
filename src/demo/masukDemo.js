// Masuk sebagai peran demo dari luar halaman masuk (dipakai Panduan alur). Urutannya sama dengan AuthLogin.
import axiosInstance from '../utils/axiosInstance';
import { sesiDariResponsLogin } from '../apps/auth/sesiLogin';
import { siapkanSesiPemantauan } from '../components/wali-mobile/apiMobile';
import { potretSesiMobile } from '../components/wali-mobile/sesiMobile';
import { setUser } from '../store/apps/user/userSlice';
import { ambilDeviceId } from '../utils/deviceId';
import { penyimpanKunciHasilTidakPasti } from '../utils/hasilTidakPasti';
import { toko } from './sumber.js';

/** Sesudah `await` ini selesai sesi belum berubah: pemanggil menjalankan `terapkan()` di rute tanpa penjaga. */
export async function siapkanMasuk(peran, { dispatch, queryClient }) {
  const isi = await toko.ambil(peran);
  const email = isi.login.email;
  const deviceId = ambilDeviceId();
  const potret = potretSesiMobile();
  toko.pilih(peran);
  const respons = await axiosInstance.post('/api/v1/login', { email, password: 'demo', deviceId });
  const { role, user } = sesiDariResponsLogin(respons.data, deviceId);
  return function terapkan() {
    queryClient.clear();
    penyimpanKunciHasilTidakPasti.bersihkan();
    dispatch(setUser(user));
    void siapkanSesiPemantauan(role, { email, password: 'demo' }, { potret });
  };
}
