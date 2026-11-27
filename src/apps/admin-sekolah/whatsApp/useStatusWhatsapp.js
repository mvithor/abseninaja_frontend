import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import {
  QUERY_KEY_WHATSAPP_STATUS,
  adalahGalatWhatsappNonaktif,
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
  const query = useQuery({
    queryKey: QUERY_KEY_WHATSAPP_STATUS,
    queryFn: fetchStatusWhatsapp,
    staleTime: 60000,
    refetchOnWindowFocus: false,
    retry: (failureCount, err) => {
      if (adalahGalatWhatsappNonaktif(err)) return false;
      const status = err?.response?.status;
      if (status && status >= 400 && status < 500) return false;
      return failureCount < 1;
    },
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
