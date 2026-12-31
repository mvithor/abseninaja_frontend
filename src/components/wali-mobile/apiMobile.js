import axios from 'axios';
import { ambilDeviceId, KUNCI_DEVICE_MOBILE } from 'src/utils/deviceId';
import { MOBILE_AUTH, pesanMobile, sesiMobileHabis } from './mobileConfig';
import {
  ambilSesiMobile, hapusSesiMobile, hapusSesiMobileMilik, mulaiLoginMobile, pemilikSesiMobile, potretSesiMobile,
  simpanSesiMobile, tandaiLoginMobileGagal, tokenMobile,
} from './sesiMobile';

// Klien API mobile wali (PRD Frontend Mobile Wali). Terpisah dari axiosInstance karena tokennya berbeda dan
// aturan sesinya berbeda: token tidak valid dijawab 403, bukan 401 (PRD §6.3, §8 no. 1).
const axiosMobile = axios.create({ baseURL: import.meta.env.VITE_API_URL, timeout: 60000 });

const deviceIdMobile = () => ambilDeviceId(undefined, KUNCI_DEVICE_MOBILE);
// Dimuat saat dibutuhkan saja: menghindari impor melingkar dengan axiosInstance (store) dan stub uji yang tidak
// menyediakan forceLogout.
const forceLogout = () => import('src/utils/axiosInstance').then((m) => m.forceLogout());
const isAuth = (url) => String(url || '').includes(MOBILE_AUTH);
// Login berjalan di latar; tanpa batas yang wajar keadaan "menyiapkan" bisa menggantung.
const BATAS_LOGIN_MS = 20_000;

// Server menolak aplikasi ponsel lama di rute `/api/v1/mobile/**`; penanda ini menyatakan permintaan dari Portal Wali web.
// Digabung dengan penanda lain (server memecah nilai header pada koma atau spasi), tidak menimpanya.
const PENANDA_PORTAL = 'portal-wali-v1';
const denganPenandaPortal = (nilai) => {
  const daftar = String(nilai || '').split(/[\s,]+/).filter(Boolean);
  if (!daftar.includes(PENANDA_PORTAL)) daftar.push(PENANDA_PORTAL);
  return daftar.join(', ');
};

axiosMobile.interceptors.request.use((config) => {
  // Di atas semua cabang: login dan logout juga harus berpenanda.
  config.headers.set('X-Client-Features', denganPenandaPortal(config.headers.get('X-Client-Features')));
  // Logout membawa tokennya sendiri (dibaca sebelum penyimpanan dibersihkan): jangan ditimpa.
  if (config.headers?.Authorization) return config;
  if (isAuth(config.url) && !String(config.url).endsWith('/logout')) return config;
  const token = tokenMobile();
  if (!token) {
    // Token 24 jam habis (tanpa refresh, PRD §5.1): masuk ulang. Belum pernah login mobile: kartu "aktifkan".
    if (ambilSesiMobile()?.accessToken) {
      hapusSesiMobileMilik(pemilikSesiMobile());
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
    // Jawaban terlambat untuk token yang sudah diganti (tab lain masuk) diabaikan: sesi yang tersimpan sekarang, dibaca
    // langsung dari penyimpanan, milik sesi lain dan tidak boleh disentuh.
    const tersimpan = ambilSesiMobile()?.accessToken;
    const masihBerlaku = Boolean(tersimpan) && error.config?.headers?.Authorization === `Bearer ${tersimpan}`;
    if (!isAuth(error.config?.url) && masihBerlaku && sesiMobileHabis(error)) {
      hapusSesiMobileMilik(pemilikSesiMobile());
      forceLogout();
    }
    return Promise.reject(error);
  },
);

/**
 * Login API mobile untuk akun web yang sedang masuk. Tidak pernah menggagalkan atau menahan login web: keadaannya dibaca
 * komponen lewat `useSesiMobile` (menyiapkan, aktif, atau gagal dengan pesan server). Jawaban yang tiba sesudah akun berganti
 * atau sesudah ada percobaan yang lebih baru dibuang tanpa disimpan.
 * @returns {Promise<boolean>} true bila sesi pemantauan aktif.
 */
export const masukMobile = async ({ email, password }) => {
  const percobaan = mulaiLoginMobile();
  if (!percobaan) return false;
  try {
    const { data } = await axiosMobile.post(
      `${MOBILE_AUTH}/login`,
      { email: String(email || '').trim(), password, deviceId: deviceIdMobile() },
      { timeout: BATAS_LOGIN_MS },
    );
    if (!data?.accessToken) throw new Error('Respons login tanpa token');
    if (!percobaan.masihBerlaku()) return false;
    simpanSesiMobile({ accessToken: data.accessToken, sekolahTimezone: data.sekolahTimezone, email: data.email || email, userId: percobaan.userId });
    // Notifikasi push web (FCM) belum dipasang di aplikasi web; pendaftaran token dilewati (PRD §5.4 opsional).
    return true;
  } catch (err) {
    if (percobaan.masihBerlaku()) {
      tandaiLoginMobileGagal(pesanMobile(err, 'Fitur pemantauan belum dapat diaktifkan.'), email, percobaan.userId);
    }
    return false;
  } finally {
    percobaan.selesai();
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
  hapusSesiMobileMilik(pemilikSesiMobile());
  try {
    await pencabutan;
  } catch {
    // Pencabutan di server bersifat best effort.
  }
};

export default axiosMobile;

/**
 * Dipanggil halaman login sesudah login web berhasil (tanpa ditunggu). Sesi mobile yang lama dibuang SEKARANG, sebelum sesi
 * web baru ditulis ke penyimpanan; hanya wali yang lalu masuk ke API mobile.
 * `potret` = isi kunci bersama saat formulir dikirim: bila tab lain menulisnya selagi menunggu jawaban, milik tab itu dan
 * tidak dihapus.
 */
export const siapkanSesiPemantauan = async (role, kredensial, { potret, aksesTerbatasRefund = false } = {}) => {
  if (potret === undefined || potretSesiMobile() === potret) hapusSesiMobile();
  if (aksesTerbatasRefund) return false;
  if (role === 'wali siswa') return masukMobile(kredensial);
  return false;
};
