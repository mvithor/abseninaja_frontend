// Pratinjau pengecekan dan pengiriman Finalisasi (operasional.MD 28.15.3 dan 28.15.4). Pratinjau hanya dimuat saat dialog
// terbuka; setelah pengiriman berhasil, daftar Perangkat Ajar dan riwayat dimuat ulang.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { bacaFinalisasi, HEADER_FITUR, susunBadanFinalisasi } from 'src/components/perangkat-ajar/finalisasiPerangkat';
import { GURU_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { KUNCI_PERANGKAT_SAYA } from 'src/components/perangkat-ajar/perangkatSaya';

const KUNCI = 'guru-finalisasi';

export const usePratinjauFinalisasi = (semesterId, aktif) => useQuery({
  queryKey: [KUNCI, semesterId],
  enabled: Boolean(aktif && semesterId),
  // Daftar dibaca ulang setiap dialog dibuka: server tidak menyimpan pilihan dan keadaan dokumen bisa berubah.
  gcTime: 0,
  retry: false,
  queryFn: async () => {
    const res = await axiosInstance.get(`${GURU_API}/perangkat-ajar/finalisasi`, {
      params: { semester_ajaran_id: semesterId }, headers: HEADER_FITUR,
    });
    return bacaFinalisasi(res.data);
  },
});

export const useKirimFinalisasi = (semesterId) => {
  const klien = useQueryClient();
  return useMutation({
    mutationKey: ['finalisasi-perangkat-ajar'],
    mutationFn: async (dipilih) => {
      const res = await axiosInstance.post(
        `${GURU_API}/perangkat-ajar/finalisasi`, susunBadanFinalisasi(semesterId, dipilih), { headers: HEADER_FITUR },
      );
      return res.data;
    },
    onSettled: () => {
      klien.invalidateQueries({ queryKey: [KUNCI_PERANGKAT_SAYA] });
      klien.invalidateQueries({ queryKey: ['perangkat-ajar-riwayat', GURU_API] });
      klien.invalidateQueries({ queryKey: [KUNCI, semesterId] });
    },
  });
};
