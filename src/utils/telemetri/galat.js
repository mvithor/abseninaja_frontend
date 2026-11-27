// Memilah galat: mana yang memang diharapkan (tidak dikirim), mana galat aplikasi, dan kapan galat muat
// potongan bundel (sesudah rilis baru) boleh diselesaikan dengan satu muat ulang otomatis.

import { KODE_5XX_PASTI_TANPA_TULIS } from '../hasilTidakPasti.js';

const POLA_POTONGAN = /^(?:Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (?:CSS )?chunk \S+ failed)/i;
const PESAN_JARINGAN = new Set(['Failed to fetch', 'Load failed', 'Network Error', 'NetworkError when attempting to fetch resource.']);
const KODE_AXIOS_JARINGAN = new Set(['ERR_NETWORK', 'ERR_CANCELED', 'ECONNABORTED', 'ETIMEDOUT']);

const teksTerisi = (nilai) => typeof nilai === 'string' && nilai.trim() !== '';

export function adalahGalatMuatPotongan(galat) {
  return galat?.name === 'ChunkLoadError' || (typeof galat?.message === 'string' && POLA_POTONGAN.test(galat.message));
}

// Jawaban 4xx yang menjelaskan sendiri sebabnya (`msg`, `message`, atau `kode`) sudah ditangani layar.
const berpesan = (respons) => {
  const data = respons.data;
  if (teksTerisi(data?.msg) || teksTerisi(data?.message) || teksTerisi(data?.kode)) return true;
  // Unduhan (`responseType: 'blob'`): badan JSON tidak terbaca di sini, cukup dilihat jenisnya.
  const biner = (typeof Blob === 'function' && data instanceof Blob) || data instanceof ArrayBuffer;
  return biner && String(respons.headers?.['content-type'] ?? '').includes('json');
};

export function adalahGalatDiharapkan(galat) {
  if (galat === null || typeof galat !== 'object') return false;
  if (galat.tanpaKirim === true || galat.__CANCEL__ === true) return true;
  if (galat.name === 'CanceledError' || galat.name === 'AbortError' || galat.code === 'ERR_CANCELED') return true;

  const respons = galat.response;
  if (respons && typeof respons.status === 'number') {
    const { status } = respons;
    if (status === 401) return true;
    if (status >= 400 && status < 500) return berpesan(respons);
    const kode = respons.data?.kode;
    return Object.hasOwn(KODE_5XX_PASTI_TANPA_TULIS, kode ?? '') && KODE_5XX_PASTI_TANPA_TULIS[kode] === status;
  }
  // Tanpa respons: luring, batas waktu, atau permintaan terputus.
  if (galat.isAxiosError) return KODE_AXIOS_JARINGAN.has(galat.code) || (!galat.code && Boolean(galat.request));

  if (galat.message === 'Token expired') return true;
  if (PESAN_JARINGAN.has(galat.message)) return true;
  return typeof galat.message === 'string' && galat.message.startsWith('ResizeObserver loop');
}

export const KUNCI_MUAT_ULANG = 'abseninaja:muat-ulang-potongan';
export const JEDA_MUAT_ULANG_MS = 10 * 60 * 1000;

/**
 * `true` berarti pemanggil boleh memuat ulang halaman sekarang (dan percobaan itu sudah dicatat).
 * Tidak pernah dua kali dalam satu jeda, tidak saat luring, dan tidak bila catatan tidak dapat disimpan:
 * tanpa catatan, muat ulang dapat berulang tanpa ujung.
 */
export function cobaMuatUlangOtomatis({ daring, penyimpanan, kini }) {
  if (daring === false) return false;
  try {
    const gudang = penyimpanan();
    const sebelumnya = Number(gudang.getItem(KUNCI_MUAT_ULANG));
    if (sebelumnya && kini - sebelumnya < JEDA_MUAT_ULANG_MS) return false;
    gudang.setItem(KUNCI_MUAT_ULANG, String(kini));
    return gudang.getItem(KUNCI_MUAT_ULANG) === String(kini);
  } catch {
    return false;
  }
}
