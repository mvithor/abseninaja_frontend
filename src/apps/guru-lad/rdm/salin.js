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

/** Empat angka tidak tumpang tindih: jumlahnya sama dengan banyak nilai SAS terisi di kelas guru sebelumnya. */
export const HASIL_SALIN = [
  ['disalin', 'Disalin ke kelas ini'],
  ['sudah_terisi', 'Murid sudah punya nilai di kelas ini, dibiarkan'],
  ['tanpa_pasangan', 'Murid tidak ditemukan atau tidak aktif di kelas ini, tidak disalin'],
  ['dari_aplikasi', 'Nilai dari penilaian aplikasi di kelas lama, tidak disalin'],
];
export const jumlahHasil = (hasil) => HASIL_SALIN.reduce((jumlah, [kunci]) => jumlah + (hasil[kunci] ?? 0), 0);
