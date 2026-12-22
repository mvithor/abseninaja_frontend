// Memasang adapter rekaman pada semua klien HTTP. Hanya dimuat lewat `import()` di cabang `VITE_DEMO=1` pada
// `src/index.jsx`, sehingga build biasa tidak membawa berkas ini maupun rekaman.
import axios from 'axios';
import axiosInstance from '../utils/axiosInstance';
import axiosMobile from '../components/wali-mobile/apiMobile';
import { klienVerifikasi } from '../apps/verifikasi-dokumen/apiVerifikasiDokumen';
import { buatAdapter } from './adapter.js';
import { sumber, tanganiTulis, toko } from './sumber.js';
import { umumkan } from './pemberitahuan.js';

export { default as LapisanDemo } from './LapisanDemo.jsx';

export function pasangDemo(store) {
  const adapter = buatAdapter({ sumber, toko, tanganiTulis, tokenSesi: () => store.getState().user.accessToken, umumkan });
  // `axios` global ikut diganti: klien baru yang dibuat sesudah ini mewarisi adapter demo.
  [axios, axiosInstance, axiosMobile, klienVerifikasi].forEach((klien) => { klien.defaults.adapter = adapter; });
}
