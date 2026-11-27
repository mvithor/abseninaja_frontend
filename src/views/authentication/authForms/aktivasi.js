// Keputusan murni tampilan dan validasi token halaman aktivasi akun.
// Dipisah dari komponen JSX agar perilakunya dapat diuji langsung di node:test.
import { mengandungSegmenTitik } from '../../../utils/endpointPublik.js';
import { bahasaLayar } from '../../../utils/istilahLayar.js';

export const PESAN_SUKSES_APLIKASI = 'Akun sudah aktif. Silakan masuk lewat aplikasi Abseninaja.';
export const PESAN_SUKSES_WEB = 'Akun sudah aktif. Silakan masuk lewat web Abseninaja.';
export const PESAN_GALAT_TAUTAN_AKTIVASI = 'Link aktivasi tidak valid atau sudah kadaluarsa.';
export const PANJANG_MIN_SANDI = 8;
export const PANJANG_MAKS_BYTE_SANDI = 72;
export const KETERANGAN_SANDI_BARU =
  'Minimal 8 karakter dan maksimal 72 (huruf beraksen dan emoji dihitung lebih dari satu), '
  + 'memuat huruf dan angka, tidak boleh satu karakter berulang.';

const encoderUtf8 = new TextEncoder();

/**
 * Validasi sandi baru dengan urutan dan pesan yang sama dengan backend (`src/helpers/sandi.js`).
 * Mengembalikan pesan galat atau `null` bila sah. Tanpa kata ganti "Anda".
 */
export const periksaSandiBaru = (sandi) => {
  if (typeof sandi !== 'string') return 'Sandi baru wajib diisi.';
  if (sandi.length < PANJANG_MIN_SANDI) return `Sandi baru minimal ${PANJANG_MIN_SANDI} karakter.`;
  if (encoderUtf8.encode(sandi).length > PANJANG_MAKS_BYTE_SANDI) {
    return bahasaLayar(`Sandi baru terlalu panjang (maksimal ${PANJANG_MAKS_BYTE_SANDI} byte).`);
  }
  if (!/\p{L}/u.test(sandi) || !/\d/.test(sandi)) {
    return 'Sandi baru harus memuat huruf dan angka.';
  }
  if (new Set(sandi).size === 1) {
    return 'Sandi baru tidak boleh satu karakter yang diulang.';
  }
  return null;
};

export const bacaPesanGalatAktivasi = (error) => {
  const data = error?.response?.data;
  const msg = typeof data?.msg === 'string' ? data.msg.trim() : '';
  const message = typeof data?.message === 'string' ? data.message.trim() : '';
  return bahasaLayar(msg || message) || 'Terjadi kesalahan saat aktivasi akun.';
};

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

/**
 * Keputusan kirim form aktivasi (M9): sandi diperiksa dengan aturan backend dan konfirmasi harus sama
 * sebelum `onKirim` dipanggil. Mengembalikan `{ terkirim, alasan? }`.
 */
export const prosesKirimAktivasi = ({
  password,
  confPassword,
  userId,
  token,
  isPending = false,
  onGalat,
  onKirim,
} = {}) => {
  if (isPending) return { terkirim: false, alasan: 'terkunci' };
  const galatSandi = periksaSandiBaru(password);
  if (galatSandi) {
    onGalat?.(galatSandi);
    return { terkirim: false, alasan: 'sandi_tidak_valid' };
  }
  if (password !== confPassword) {
    onGalat?.('Konfirmasi password tidak sama.');
    return { terkirim: false, alasan: 'konfirmasi_berbeda' };
  }
  onKirim?.({ userId, password, token });
  return { terkirim: true };
};
