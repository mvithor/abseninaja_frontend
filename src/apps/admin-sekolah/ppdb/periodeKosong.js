// Sekolah tanpa periode PPDB adalah keadaan biasa, bukan galat: jawaban server itu diubah menjadi data kosong,
// sehingga tidak diulang dan tidak tampil merah. Rutenya tidak membawa `kode`, jadi status dan pesan dicocokkan
// persis; jawaban lain tetap galat.

export const RUTE_PERIODE_PPDB = '/dashboard/admin-sekolah/ppdb-period';

const jawabanKosong = (status, msg) => (hasil) => (galat) => {
  if (galat?.response?.status === status && galat.response.data?.msg === msg) return hasil;
  throw galat;
};

/** Rute `ppdb-overview`: tidak ada periode selain yang diarsipkan. */
export const bilaTanpaPeriode = jawabanKosong(404, 'PPDB Period tidak ditemukan');

/** Dropdown sesi tes: tidak ada periode berstatus OPEN. */
export const bilaTanpaPeriodeBuka = jawabanKosong(409, 'Tidak ada PPDB Period aktif (status OPEN) untuk sekolah ini');
