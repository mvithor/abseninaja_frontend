import { useQuery } from '@tanstack/react-query';
import { belumTerbukti, cobaUlangBk } from './aksesBk';
import { useKunciBuka } from './useKunciBuka';

/**
 * Daftar berisi data murid: hanya jawaban SUKSES sejak pembukaan dan saringan ini yang tampil. Salinan dari pembukaan atau
 * saringan lain tidak pernah dipakai, dan data disembunyikan bila pemeriksaan ulangnya gagal atau terjeda.
 *
 * `kunci` adalah kunci kueri; `saringan` menentukan isi daftar. Perubahan di luar saringan (halaman, limit) meneruskan baris
 * yang sudah terbukti selama halaman berikutnya dimuat. Tetap satu permintaan per kunci.
 */
export const useKueriPrivat = ({ kunci, saringan, queryFn, ...opsi }) => {
  const buka = useKunciBuka(JSON.stringify(saringan));
  const kueri = useQuery({
    retry: cobaUlangBk,
    ...opsi,
    queryKey: [...kunci, buka],
    queryFn,
    placeholderData: (lama, sebelum) => (sebelum?.queryKey.at(-1) === buka ? lama : undefined),
    gcTime: 0,
  });
  const gagal = belumTerbukti(kueri);
  return {
    data: gagal ? undefined : kueri.data,
    memuat: !gagal && kueri.data === undefined,
    gagal,
    error: kueri.error,
    isPlaceholderData: kueri.isPlaceholderData,
    refetch: kueri.refetch,
  };
};
