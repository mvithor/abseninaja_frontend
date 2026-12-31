// Sakelar kantin belum diketahui: apakah jawaban konteks masih ditunggu. Benar selagi konteks pertama belum menjawab, atau
// sudah menjawab tanpa kantin tetapi sesi belum diperbarui. Konteks gagal atau luring: tidak ditunggu lagi.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { ambilKonteks, kunciKonteks } from 'src/hooks/useKonteks';
import { FITUR_KANTIN } from './aturanKantin';

export default function useMenungguKonteksKantin() {
  const user = useSelector((state) => state.user);
  // Pengamat saja (`enabled: false`): GET konteks milik useKonteks di FullLayout.
  const konteks = useQuery({
    queryKey: kunciKonteks(user?.userId, user?.accessToken),
    queryFn: () => ambilKonteks(axiosInstance, user?.accessToken, user?.userId),
    enabled: false,
    retry: false,
  });
  const larik = konteks.data?.fiturAktif;
  return (konteks.status === 'pending' && !konteks.isFetched && konteks.fetchStatus !== 'paused')
    || (Array.isArray(larik) && !larik.includes(FITUR_KANTIN));
}
