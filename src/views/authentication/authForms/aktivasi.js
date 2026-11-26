// Keputusan murni tampilan halaman aktivasi akun.
// Dipisah dari komponen JSX agar perilakunya dapat diuji langsung di node:test.

export const PESAN_SUKSES_APLIKASI = 'Akun sudah aktif. Silakan masuk lewat aplikasi Abseninaja.';
export const PESAN_SUKSES_WEB = 'Akun sudah aktif. Silakan masuk lewat web Abseninaja.';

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
  isActivated = false,
  isLoading = false,
  isError = false,
  adaData = false,
} = {}) => {
  // Cabang sukses mutasi harus menang paling dulu, bahkan jika kueri lama
  // memuat ulang atau mengembalikan 404 sesudah token dikosongkan backend.
  if (isSuccess) return 'sukses';
  if (isActivated) return 'sukses';
  if (isLoading && !adaData) return 'memuat';
  // Pengambilan ulang yang gagal tidak boleh menimpa formulir yang sudah memuat data.
  if (isError && !adaData) return 'galat';
  return 'form';
};
