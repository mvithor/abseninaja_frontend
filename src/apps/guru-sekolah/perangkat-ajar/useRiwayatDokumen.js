// Riwayat versi satu dokumen untuk lembar rincian: satu permintaan per dokumen yang dibuka, tidak pernah di muka per baris.
// Penanda klien wajib agar draf ikut tampil bagi guru (operasional.MD 28.15.1).
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { HEADER_FITUR } from 'src/components/perangkat-ajar/finalisasiPerangkat';
import { GURU_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';

export const kunciRiwayat = (dokumenId) => ['perangkat-ajar-riwayat', GURU_API, dokumenId];

export const useRiwayatDokumen = (dokumenId, aktif) => useQuery({
  queryKey: kunciRiwayat(dokumenId),
  enabled: Boolean(aktif && dokumenId),
  queryFn: async () => {
    const res = await axiosInstance.get(`${GURU_API}/perangkat-ajar/dokumen/${dokumenId}/riwayat`, { headers: HEADER_FITUR });
    return Array.isArray(res.data?.data) ? res.data.data : [];
  },
});
