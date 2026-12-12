import axios from 'axios';
import { ambilDeviceId, KUNCI_DEVICE_MOBILE } from 'src/utils/deviceId';
import { MOBILE_AUTH, pesanMobile, sesiMobileHabis } from './mobileConfig';
import { ambilSesiMobile, hapusSesiMobile, simpanSesiMobile, tandaiLoginMobileGagal, tokenMobile } from './sesiMobile';

// Klien API mobile wali (PRD Frontend Mobile Wali). Terpisah dari axiosInstance karena tokennya berbeda dan
// aturan sesinya berbeda: token tidak valid dijawab 403, bukan 401 (PRD §6.3, §8 no. 1).
const axiosMobile = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 60000 });

const deviceIdMobile = () => ambilDeviceId(globalThis.localStorage, KUNCI_DEVICE_MOBILE);
// Dimuat saat dibutuhkan saja: menghindari impor melingkar dengan axiosInstance (store) dan stub uji yang tidak
// menyediakan forceLogout.
const forceLogout = () => import('src/utils/axiosInstance').then((m) => m.forceLogout());
const isAuth = (url) => String(url || '').includes(MOBILE_AUTH);

axiosMobile.interceptors.request.use((config) => {
  // Logout membawa tokennya sendiri (dibaca sebelum penyimpanan dibersihkan): jangan ditimpa.
  if (config.headers?.Authorization) return config;
  if (isAuth(config.url) && !String(config.url).endsWith('/logout')) return config;
  const token = tokenMobile();
  if (!token) {
    // Token 24 jam habis (tanpa refresh, PRD §5.1): masuk ulang. Belum pernah login mobile: kartu "aktifkan".
    if (ambilSesiMobile()?.accessToken) {
      hapusSesiMobile();
      forceLogout();
    }
    const err = new Error('Sesi pemantauan belum aktif');
    err.kode = 'TANPA_SESI';
    return Promise.reject(err);
  }
  config.headers.Authorization = `Bearer ${token}`;
  return config;
});

axiosMobile.interceptors.response.use(
  (r) => r,
  (error) => {
    // 401, atau 403 sesi habis (bukan INVALID_ROLE_FOR_MOBILE): kembali ke halaman masuk tanpa layar rusak.
    // Jawaban untuk token yang sudah diganti (tab lain masuk) diabaikan: sesi tersimpan kini milik orang lain.
    const tokenPermintaan = error.config?.headers?.Authorization;
    const masihBerlaku = tokenPermintaan === `Bearer ${ambilSesiMobile()?.accessToken}`;
    if (!isAuth(error.config?.url) && masihBerlaku && sesiMobileHabis(error)) {
      hapusSesiMobile();
      forceLogout();
    }
    return Promise.reject(error);
  },
);

/**
 * Login API mobile dengan kredensial yang baru saja dipakai di web. Gagal tidak menggagalkan login web:
 * fitur pemantauan menampilkan pesan dari server (mis. "Akun belum terhubung ke sekolah").
 * @returns {Promise<boolean>} true bila sesi pemantauan aktif.
 */
export const masukMobile = async ({ email, password }) => {
  try {
    const { data } = await axiosMobile.post(`${MOBILE_AUTH}/login`, { email: String(email || '').trim(), password, deviceId: deviceIdMobile() });
    if (!data?.accessToken) throw new Error('Respons login tanpa token');
    simpanSesiMobile({ accessToken: data.accessToken, sekolahTimezone: data.sekolahTimezone, email: data.email || email });
    // Notifikasi push web (FCM) belum dipasang di aplikasi web; pendaftaran token dilewati (PRD §5.4 opsional).
    return true;
  } catch (err) {
    tandaiLoginMobileGagal(pesanMobile(err, 'Fitur pemantauan belum dapat diaktifkan.'), email);
    return false;
  }
};

/** Cabut sesi mobile di server (best effort). Header x-device-id wajib (PRD §7.1). */
export const keluarMobile = async () => {
  const token = tokenMobile();
  const pencabutan = token
    ? axiosMobile.delete(`${MOBILE_AUTH}/logout`, {
      headers: { Authorization: `Bearer ${token}`, 'x-device-id': deviceIdMobile() },
      timeout: 5000,
    })
    : null;
  // Token lokal dibuang SEKARANG, apa pun hasil di server (PRD §4 no. 16). Menunggu jawaban dulu akan ikut membuang sesi
  // wali berikutnya yang masuk dalam jeda itu.
  hapusSesiMobile();
  try {
    await pencabutan;
  } catch {
    // Pencabutan di server bersifat best effort.
  }
};

export default axiosMobile;

/** Dipanggil kedua halaman login setelah login web berhasil: hanya wali yang butuh sesi pemantauan. */
export const siapkanSesiPemantauan = async (role, kredensial) => {
  if (role === 'wali siswa') return masukMobile(kredensial);
  hapusSesiMobile();
  return false;
};
