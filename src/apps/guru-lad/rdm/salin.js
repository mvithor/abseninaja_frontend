// Aturan murni salin nilai SAS dari kelas guru sebelumnya. Tanpa React dan axios.

/** Server yang belum punya rutenya menjawab 404 tanpa `kode`: bagian salin disembunyikan, tanpa galat. */
export const ruteBelumAda = (error) => error?.response?.status === 404 && !error.response.data?.kode;

export const PESAN_SALIN = {
  KELAS_LEPAS: 'Kelas ini sudah tidak tersambung ke Abseninaja, jadi nilai SAS tidak bisa disalin.',
  KELAS_MANUAL: 'Kelas manual tidak bisa menyalin nilai SAS dari guru lain.',
  SAS_SUDAH_DITAUTKAN: 'Kelas ini sudah menautkan penilaian aplikasi sebagai SAS, jadi nilainya tidak perlu disalin.',
  PERMINTAAN_MENUNGGU: 'Sudah ada permintaan salin yang menunggu persetujuan admin.',
  KELAS_SUMBER_TIDAK_DITEMUKAN: 'Kelas guru sebelumnya yang dipilih sudah tidak tersedia. Pilih sumber lain.',
  ISIAN_TIDAK_SAH: 'Sumber salinan tidak dikenali. Pilih sumbernya lagi, lalu minta ulang.',
};

export const HASIL_SALIN = [
  ['disalin', 'Disalin'],
  ['sudah_terisi', 'Sudah terisi'],
  ['tanpa_pasangan', 'Tanpa pasangan murid'],
  ['dari_aplikasi', 'Dari aplikasi'],
];
