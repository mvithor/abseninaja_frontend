import { useQueryClient } from '@tanstack/react-query';
import { kunciLad } from './api';
import { ditolakKarenaDikelola } from './izin';

/**
 * Dipanggil dengan galat dari tindakan tulis. Penolakan DIKELOLA_ABSENINAJA berarti `izin` dari ping sudah usang, jadi
 * ping dibaca lagi dan tombolnya hilang tanpa muat ulang halaman. Permintaannya tidak dikirim ulang; pesan galatnya
 * tetap diurus pemanggil.
 */
export default function useSegarkanIzin() {
  const qc = useQueryClient();
  return (error) => {
    if (ditolakKarenaDikelola(error)) qc.invalidateQueries({ queryKey: kunciLad.akses });
  };
}
