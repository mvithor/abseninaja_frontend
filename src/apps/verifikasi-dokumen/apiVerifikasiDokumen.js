// Klien tipis verifikasi dokumen publik. SENGAJA bukan `src/utils/axiosInstance.js`: klien itu membawa Bearer,
// interceptor sesi, dan `forceLogout`, semuanya salah untuk halaman tanpa login. Tanpa interceptor di sini, sehingga
// telemetri (yang menempel di klien utama) juga tidak melihat permintaan ini.
//
// Kontrak: operasional.MD backend bagian 48.6. Satu GET per pemeriksaan. Hasil selalu objek terstruktur:
//   { jenis: 'ok', dokumen } | { jenis: 'tidak-ditemukan' } | { jenis: 'tunggu', detik } | { jenis: 'sibuk' }
//   | { jenis: 'galat', pesan } | { jenis: 'batal' }
// Tidak melempar, dan pesan galat tidak pernah memuat URL, nomor, atau kode.

import axios from 'axios';
import { PESAN, bentukDokumen, detikTunggu, kodeBerstrip, nomorSah } from './aturanVerifikasi.js';

export const DASAR_VERIFIKASI = '/api/v1/public/verifikasi-dokumen';
const STATUS_TERSTRUKTUR = new Set([200, 404, 429, 503]);

export const klienVerifikasi = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  // Tanpa kredensial dan tanpa XSRF sama sekali. `withCredentials: false` hanya berlaku lintas origin untuk XHR; cookie origin sama
  // tetap ikut pada XHR. Karena itu HANYA adaptor `fetch` (tanpa cadangan XHR): `withCredentials: false` menjadi `credentials: 'omit'`.
  // Bila Fetch tidak tersedia, hasilnya galat umum tanpa permintaan. Header XSRF dimatikan (axios menambahkannya pada URL origin sama).
  // `redirect: 'error'`: satu pemeriksaan harus menuju endpoint yang disepakati; pengalihan menjadi galat umum.
  withCredentials: false,
  withXSRFToken: false,
  xsrfCookieName: null,
  xsrfHeaderName: null,
  adapter: 'fetch',
  fetchOptions: { referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error' },
  timeout: 15000,
  headers: { Accept: 'application/json' },
  validateStatus: (status) => STATUS_TERSTRUKTUR.has(status),
});

/**
 * @param {string} nomor nomor dokumen dari URL (disandi untuk segmen jalur)
 * @param {string} kode kode cek; dinormalkan ke 4-4-4 sebelum kirim
 * @param {{ signal?: AbortSignal, klien?: { get: Function } }} [opsi] `klien` hanya untuk uji
 */
export async function periksaDokumen(nomor, kode, { signal, klien = klienVerifikasi } = {}) {
  const kodeKirim = kodeBerstrip(kode);
  if (!nomorSah(nomor) || kodeKirim === null) {
    // Nomor harus sesuai kontrak (bukan `.`, `..`, atau teks bebas) sebelum URL dibangun. Bentuk salah ditolak di sini;
    // satu pesan yang sama dengan penolakan server, tanpa permintaan.
    return { jenis: 'tidak-ditemukan' };
  }
  let jawab;
  try {
    // Tanpa Fetch tidak ada transport yang boleh dipakai (bukan XHR): galat umum, tanpa permintaan.
    if (klien === klienVerifikasi && typeof globalThis.fetch !== 'function') return { jenis: 'galat', pesan: PESAN.galatUmum };
    jawab = await klien.get(`${DASAR_VERIFIKASI}/${encodeURIComponent(nomor)}`, { params: { kode: kodeKirim }, signal });
  } catch (galat) {
    if (signal?.aborted || galat?.code === 'ERR_CANCELED' || galat?.name === 'CanceledError') return { jenis: 'batal' };
    return { jenis: 'galat', pesan: PESAN.galatUmum };
  }
  switch (jawab?.status) {
    case 200: {
      const dokumen = bentukDokumen(jawab.data);
      return dokumen ? { jenis: 'ok', dokumen } : { jenis: 'galat', pesan: PESAN.bentukAsing };
    }
    case 404:
      return { jenis: 'tidak-ditemukan' };
    case 429:
      return { jenis: 'tunggu', detik: detikTunggu(jawab.headers?.['retry-after']) };
    case 503:
      return { jenis: 'sibuk' };
    default:
      return { jenis: 'galat', pesan: PESAN.galatUmum };
  }
}
