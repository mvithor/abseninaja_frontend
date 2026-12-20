import { kunciKandidatSemua, kunciPenggantianSemua } from './api.js';

/**
 * Sesudah menulis penggantian. Berhasil: bacaan yang sedang berjalan dibatalkan (bisa membawa keadaan sebelum tulis) dan
 * semuanya hanya ditandai usang; `segarkanPenggantian` mengambilnya sesudah dialog lepas dan rentang pindah. Gagal: dialog
 * tetap terbuka, jadi yang sedang tampil diambil ulang.
 */
export default function muatUlangPenggantian(queryClient, userId, berhasil) {
  const daftar = { queryKey: kunciPenggantianSemua(userId) };
  if (berhasil) queryClient.cancelQueries(daftar);
  queryClient.invalidateQueries({ ...daftar, refetchType: berhasil ? 'none' : 'active' });
  queryClient.invalidateQueries({ queryKey: kunciKandidatSemua(userId), refetchType: berhasil ? 'none' : 'active' });
}

/** Satu GET untuk rentang yang tampil; bacaan yang baru dimulai oleh pindah rentang dipakai, tidak diulang. */
export const segarkanPenggantian = (queryClient, userId) => queryClient.refetchQueries(
  { queryKey: kunciPenggantianSemua(userId), type: 'active' },
  { cancelRefetch: false },
);
