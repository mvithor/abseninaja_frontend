import { MEREK, STATUS_LATAR, STATUS_TEKS } from 'src/theme/admin/token';

/** [warna sampul, teks avatar, latar avatar] per nada pembeda (lihat `nada` di dataGuru). */
export const NADA = {
  m: [MEREK[700], MEREK[800], MEREK[100]],
  h: [STATUS_TEKS.sakit, STATUS_TEKS.sakit, STATUS_LATAR.sakit],
  a: [STATUS_TEKS.terlambat, STATUS_TEKS.terlambat, STATUS_LATAR.terlambat],
  c: [STATUS_TEKS.izin, STATUS_TEKS.izin, STATUS_LATAR.izin],
};
