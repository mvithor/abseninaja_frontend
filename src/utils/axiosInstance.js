import axios from 'axios';
import { store } from '../store/Store';
import { clearUser } from '../store/apps/user/userSlice';
import isTokenExpired from './isTokenExpired';
import {
  buatRequestInterceptor,
  buatResponseErrorInterceptor,
} from './axiosInterceptors';
import { penyimpanKunciHasilTidakPasti } from './hasilTidakPasti.js';
import { logDev } from './konsolDev.js';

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
  const tujuan = '/login';
  store.dispatch(clearUser());
  // Sudah di halaman login berarti tidak ada muat ulang halaman, jadi memori sesi dikosongkan di sini.
  penyimpanKunciHasilTidakPasti.bersihkan();
  if (isForcingLogout || window.location.pathname === tujuan) return;
  isForcingLogout = true;
  window.location.href = `${tujuan}?expired=true`;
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
