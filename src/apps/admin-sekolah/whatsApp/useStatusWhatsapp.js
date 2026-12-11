import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import {
  QUERY_KEY_WHATSAPP_STATUS,
  buatOpsiKueriStatusWhatsapp,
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
  // Galat jaringan/CORS dan 503 WHATSAPP_NONAKTIF: komponen lain pada halaman yang sama tidak memicu permintaan
  // ulang saat dipasang (lihat `bolehUlangKueriStatusSaatPasang`).
  const query = useQuery(buatOpsiKueriStatusWhatsapp({
    queryFn: fetchStatusWhatsapp,
    galatTersimpan,
    enabled,
  }));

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
