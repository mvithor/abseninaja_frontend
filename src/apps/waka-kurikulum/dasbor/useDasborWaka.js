// Kueri dasbor Waka. Tiap kueri satu permintaan, berapa pun isi antreannya: ringkasan, tenggat, antrean buka kunci, dan
// daftar milik tab yang sedang terbuka saja. Semua kunci selain buka kunci berawalan 'waka-perangkat-ringkasan', sehingga
// validasi, keputusan buka kunci, dan perubahan tenggat menyegarkannya sekaligus.
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import {
  KUNCI_ANTREAN, ambilAntrean, paramsAntrean, ulangAntrean,
} from '../perangkat-ajar/PermintaanBukaKunci/antreanBukaKunci.js';
import { BATAS_BARIS } from './aturanDasborWaka.js';

export const KUNCI_RINGKASAN = 'waka-perangkat-ringkasan';
// Guru bisa mengunggah kapan saja.
const SEGAR_MS = 60_000;

const ambil = async (jalur, params) => (await axiosInstance.get(`${WAKA_API}/perangkat-ajar/${jalur}`, { params })).data;

const ambilBaris = async (jalur, params) => {
  const badan = await ambil(jalur, params);
  const baris = Array.isArray(badan?.data) ? badan.data : [];
  return { baris, total: badan?.meta?.total ?? baris.length };
};

export default function useDasborWaka({ semesterId, tab }) {
  const ada = Boolean(semesterId);
  const ringkasan = useQuery({
    queryKey: [KUNCI_RINGKASAN, semesterId],
    queryFn: async () => (await ambil('ringkasan', { semester_ajaran_id: semesterId }))?.data || null,
    enabled: ada,
    refetchInterval: SEGAR_MS,
  });
  const tenggat = useQuery({
    queryKey: [KUNCI_RINGKASAN, semesterId, 'tenggat'],
    queryFn: async () => (await ambilBaris('deadline', { semester_ajaran_id: semesterId })).baris,
    enabled: ada,
    refetchInterval: SEGAR_MS,
  });
  const kunci = useQuery({
    queryKey: [KUNCI_ANTREAN, semesterId, 'dasbor'],
    queryFn: () => ambilAntrean(axiosInstance, paramsAntrean({ semesterId, page: 0, rowsPerPage: BATAS_BARIS })),
    enabled: ada,
    refetchInterval: SEGAR_MS,
    retry: ulangAntrean,
  });

  const r = ringkasan.data?.ringkasan;
  const antrean = useQuery({
    queryKey: [KUNCI_RINGKASAN, semesterId, 'antrean'],
    queryFn: () => ambilBaris('validasi/antrean', { semester_ajaran_id: semesterId, page: 1, limit: BATAS_BARIS }),
    enabled: ada && tab === 'M' && (r?.menunggu_validasi ?? 0) > 0,
    refetchInterval: SEGAR_MS,
  });
  const guruLewat = useQuery({
    queryKey: [KUNCI_RINGKASAN, semesterId, 'guru', 'terlambat'],
    queryFn: () => ambilBaris('guru', { semester_ajaran_id: semesterId, status: 'terlambat', page: 1, limit: BATAS_BARIS }),
    enabled: ada && tab === 'L' && (r?.terlambat ?? 0) > 0,
    refetchInterval: SEGAR_MS,
  });
  const guruRevisi = useQuery({
    queryKey: [KUNCI_RINGKASAN, semesterId, 'guru', 'perlu_revisi'],
    queryFn: () => ambilBaris('guru', { semester_ajaran_id: semesterId, status: 'perlu_revisi', page: 1, limit: BATAS_BARIS }),
    enabled: ada && tab === 'R' && (r?.perlu_revisi ?? 0) > 0,
    refetchInterval: SEGAR_MS,
  });

  return { ringkasan, tenggat, kunci, antrean, guruLewat, guruRevisi };
}
