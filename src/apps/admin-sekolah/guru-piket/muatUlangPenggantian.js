import { kunciKandidatSemua, kunciPenggantianSemua } from './api.js';

/**
 * Sesudah menulis penggantian. Saat berhasil dialognya segera ditutup, jadi kandidat cukup ditandai usang; saat gagal
 * dialognya tetap terbuka dan kandidatnya diambil ulang.
 */
export default function muatUlangPenggantian(queryClient, userId, berhasil) {
  queryClient.invalidateQueries({ queryKey: kunciPenggantianSemua(userId) });
  queryClient.invalidateQueries({ queryKey: kunciKandidatSemua(userId), refetchType: berhasil ? 'none' : 'active' });
}
