import { kunciKandidatSemua, kunciPenggantianSemua, kunciPerluSemua } from './api.js';

/** Daftar penggantian dan daftar "Perlu pengganti": keduanya berubah oleh tiap tulisan. */
const kunciDaftar = (userId) => [kunciPenggantianSemua(userId), kunciPerluSemua(userId)];

/**
 * Sesudah menulis penggantian. Berhasil: bacaan yang sedang berjalan dibatalkan (bisa membawa keadaan sebelum tulis) dan
 * semuanya hanya ditandai usang; `segarkanPenggantian` mengambilnya sesudah dialog lepas dan rentang pindah. Gagal: dialog
 * tetap terbuka, jadi yang sedang tampil diambil ulang.
 */
export default function muatUlangPenggantian(queryClient, userId, berhasil) {
  const refetchType = berhasil ? 'none' : 'active';
  kunciDaftar(userId).forEach((queryKey) => {
    if (berhasil) queryClient.cancelQueries({ queryKey });
    queryClient.invalidateQueries({ queryKey, refetchType });
  });
  queryClient.invalidateQueries({ queryKey: kunciKandidatSemua(userId), refetchType });
}

/** Satu GET per daftar yang tampil; bacaan yang baru dimulai oleh pindah rentang dipakai, tidak diulang. */
export const segarkanPenggantian = (queryClient, userId) => Promise.all(kunciDaftar(userId).map((queryKey) => (
  queryClient.refetchQueries({ queryKey, type: 'active' }, { cancelRefetch: false })
)));
