import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import {
  QUERY_KEY_WHATSAPP_STATUS,
  bolehUlangKueriStatusSaatPasang,
  bolehUlangKueriStatusWhatsapp,
  evaluasiStatusWhatsapp,
  normalisasiResponsSesiWhatsapp,
} from './statusWhatsapp';

const fetchStatusWhatsapp = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/wa/session');
  return normalisasiResponsSesiWhatsapp(res.data);
};

/**
 * Hook tunggal bersama untuk membaca status layanan dan sesi WhatsApp tidak resmi.
 * Menggantikan dua kueri `['waSession']` berbeda bentuk sebelumnya.
 */
export default function useStatusWhatsapp({ enabled = true } = {}) {
  const klien = useQueryClient();
  const galatTersimpan = klien.getQueryState(QUERY_KEY_WHATSAPP_STATUS)?.error;
  const query = useQuery({
    queryKey: QUERY_KEY_WHATSAPP_STATUS,
    queryFn: fetchStatusWhatsapp,
    staleTime: 60000,
    refetchOnWindowFocus: false,
    retry: bolehUlangKueriStatusWhatsapp,
    // Galat jaringan atau CORS: komponen lain pada halaman yang sama tidak memicu permintaan ulang saat dipasang.
    retryOnMount: bolehUlangKueriStatusSaatPasang(galatTersimpan),
    enabled,
  });

  const evaluasi = evaluasiStatusWhatsapp({
    data: query.data,
    isPending: enabled ? query.isPending : false,
    isError: query.isError,
    error: query.error,
  });

  return {
    ...evaluasi,
    // Kueri tanpa data yang dijeda TanStack karena luring: status tidak akan datang sampai daring lagi.
    terjeda: enabled && query.fetchStatus === 'paused',
    isLoading: enabled ? query.isLoading : false,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}
