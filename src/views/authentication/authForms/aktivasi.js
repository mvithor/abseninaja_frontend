// Keputusan murni tampilan halaman aktivasi akun.
// Dipisah dari komponen JSX agar perilakunya dapat diuji langsung di node:test.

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
