// Keputusan murni tampilan dan validasi token halaman aktivasi akun.
// Dipisah dari komponen JSX agar perilakunya dapat diuji langsung di node:test.
import { mengandungSegmenTitik } from '../../../utils/endpointPublik.js';

export const PESAN_SUKSES_APLIKASI = 'Akun sudah aktif. Silakan masuk lewat aplikasi Abseninaja.';
export const PESAN_SUKSES_WEB = 'Akun sudah aktif. Silakan masuk lewat web Abseninaja.';
export const PESAN_GALAT_TAUTAN_AKTIVASI = 'Link aktivasi tidak valid atau sudah kadaluarsa.';

export const adalahTokenAktivasiValid = (token) => {
  if (typeof token !== 'string') return false;
  if (token.trim().length === 0) return false;
  if (mengandungSegmenTitik(token)) return false;
  return true;
};

export const buatUrlFormAktivasi = (token) => {
  if (!adalahTokenAktivasiValid(token)) {
    throw new Error(PESAN_GALAT_TAUTAN_AKTIVASI);
  }
  return `/api/v1/aktivasi/${encodeURIComponent(token)}`;
};

export const infoSuksesAktivasi = (pathname = '') => {
  const bersih = typeof pathname === 'string' ? pathname.trim().toLowerCase() : '';
  const jalurWali = bersih === '/auth/aktivasi' || bersih.startsWith('/auth/aktivasi/');
  if (jalurWali) {
    return {
      pesan: PESAN_SUKSES_APLIKASI,
      tampilkanTombolWeb: false,
    };
  }
  return {
    pesan: PESAN_SUKSES_WEB,
    tampilkanTombolWeb: true,
  };
};

export const tentukanTampilanAktivasi = ({
  isSuccess = false,
  tokenValid = true,
  isActivated = false,
  isLoading = false,
  isError = false,
  adaData = false,
} = {}) => {
  // Cabang sukses mutasi harus menang paling dulu, bahkan jika kueri lama
  // memuat ulang atau mengembalikan 404 sesudah token dikosongkan backend.
  if (isSuccess) return 'sukses';
  if (!tokenValid) return 'galat_tautan';
  if (isActivated) return 'sukses';
  if (isLoading && !adaData) return 'memuat';
  // Pengambilan ulang yang gagal tidak boleh menimpa formulir yang sudah memuat data.
  if (isError && !adaData) return 'galat';
  return 'form';
};
