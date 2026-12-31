// Daftar TP kelas LAD untuk satu offering (GET lad/aplikasi/pilihan-tp): satu permintaan per kelas yang dipilih.
import { useQuery } from '@tanstack/react-query';
import { ulangiMuat } from './galatPenilaian.js';

export default function usePilihanTp(api, userId, offeringId) {
  return useQuery({
    queryKey: ['guru-pilihan-tp', userId, offeringId],
    queryFn: () => api.pilihanTp(offeringId),
    enabled: Boolean(offeringId),
    retry: ulangiMuat,
  });
}
