import { useQuery, keepPreviousData } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from './pemetaanConfig';

// Ringkasan pemetaan (KPI, distribusi per dimensi, per kelas, siswa prioritas) untuk lingkup terpilih.
// Dipakai dashboard BK dan halaman Pemetaan Siswa (berbagi cache).
// `buka` (useKunciBuka): untuk layar yang menampilkan nama murid dari ringkasan. Kuncinya milik pembukaan itu, tanpa salinan
// pembukaan atau lingkup lain.
export const useRingkasanPemetaan = ({ lingkup, kelasId, buka } = {}) =>
  useQuery({
    queryKey: buka ? ['bk-pemetaan-ringkasan', { lingkup, kelasId }, buka] : ['bk-pemetaan-ringkasan', { lingkup, kelasId }],
    ...(buka ? { gcTime: 0 } : {}),
    queryFn: async () => {
      const res = await axiosInstance.get(`${BK_API}/pemetaan/ringkasan`, {
        params: { lingkup, kelas_id: kelasId || undefined },
      });
      return res.data?.data || null;
    },
    placeholderData: buka ? undefined : keepPreviousData,
    staleTime: 60_000,
    // Isian wali langsung mengubah ringkasan di server (PRD Integrasi API Portal Wali §10), tanpa notifikasi
    // realtime. Saat halaman dibuka ulang, ambil ulang walau cache belum basi; data lama tetap tampil selama memuat.
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
