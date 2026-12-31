import axios from 'axios';
import { store } from '../store/Store';
import { kepemilikanSesi, penyimpananSinkron } from '../store/sesiBersama';
import { clearUser } from '../store/apps/user/userSlice';
import isTokenExpired from './isTokenExpired';
import {
  buatRequestInterceptor,
  buatResponseErrorInterceptor,
} from './axiosInterceptors';
import { penyimpanKunciHasilTidakPasti } from './hasilTidakPasti.js';
import { logDev } from './konsolDev.js';
import { identitasSesi, KUNCI_SESI } from './penjagaSesi.js';
import { identitasDariIsi } from './kepemilikanSesi.js';
import { catatSesiBerakhir } from './penandaSesiBerakhir.js';

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 60000,
  withCredentials: true,
});

// Satu jalur untuk mengeluarkan pengguna ketika sesi tidak berlaku lagi.
// Penanda isForcingLogout mencegah banyak request paralel yang gagal bersamaan
// memicu pengalihan berkali-kali, dan tidak dialihkan bila sudah di halaman login.
let isForcingLogout = false;
export const forceLogout = () => {
  // Kepemilikan diperiksa SEBELUM clearUser: bila kunci sesi sudah milik sesi lain (tab lain masuk, atau tab ini sudah
  // dihentikan), penulisan kosong dari clearUser dibuang adaptor penyimpanan dan tab tidak dialihkan ke ?expired, yang
  // sesudah muat ulang akan mengosongkan sesi baru itu. Tab cukup dimuat ulang dan mengikuti sesi tersimpan.
  let milikTab = true;
  try {
    milikTab = kepemilikanSesi.bolehMenghapus(identitasDariIsi(penyimpananSinkron.getItem(KUNCI_SESI)));
  } catch {
    milikTab = true;
  }
  catatSesiBerakhir(identitasSesi(store.getState().user));
  store.dispatch(clearUser());
  // Sudah di halaman login berarti tidak ada muat ulang halaman, jadi memori sesi dikosongkan di sini.
  penyimpanKunciHasilTidakPasti.bersihkan();
  if (isForcingLogout || window.location.pathname === '/login') return;
  isForcingLogout = true;
  if (!milikTab) {
    window.location.reload();
    return;
  }
  window.location.href = '/login?expired=true';
};

const getAccessToken = () => store.getState().user.accessToken;

axiosInstance.interceptors.request.use(
  buatRequestInterceptor({
    getAccessToken,
    isTokenExpired,
    forceLogout,
  }),
  (error) => {
    logDev.error('Request Error:', error.message);
    return Promise.reject(error);
  }
);

axiosInstance.interceptors.response.use(
  (response) => response,
  buatResponseErrorInterceptor({ forceLogout, getAccessToken })
);

export default axiosInstance;
