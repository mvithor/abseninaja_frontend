// Kueri tambahan halaman Tenggat dan kunci cache yang harus disegarkan sesudah tenggat berubah.
import axiosInstance from 'src/utils/axiosInstance';
import { WAKA_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { ambilAntrean, KUNCI_ANTREAN } from '../perangkat-ajar/PermintaanBukaKunci/antreanBukaKunci.js';

/** Batas terbesar yang diterima server; di atas ini hitungan per jenis tidak ditampilkan. */
const BATAS_ANTREAN = 1000;

/** Sudah mengunggah per jenis. Kunci dan bentuk datanya sama dengan dasbor Waka. */
export const opsiRingkasan = (semesterId) => ({
  queryKey: ['waka-perangkat-ringkasan', semesterId],
  queryFn: async () => {
    const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/ringkasan`, { params: { semester_ajaran_id: semesterId } });
    return res.data?.data || null;
  },
  enabled: Boolean(semesterId),
  refetchOnWindowFocus: false,
});

/** Satu permintaan untuk seluruh antrean, bukan satu per jenis. */
export const opsiMintaBuka = (semesterId, aktif) => ({
  queryKey: [KUNCI_ANTREAN, semesterId, 'per-jenis'],
  queryFn: () => ambilAntrean(axiosInstance, { semester_ajaran_id: semesterId, page: 1, limit: BATAS_ANTREAN }),
  enabled: Boolean(semesterId) && aktif,
  refetchOnWindowFocus: false,
  // Hanya pelengkap: server tanpa rutenya cukup tanpa tautan.
  retry: false,
});

/** Status kunci dan penanda terlambat dihitung ulang server; permintaan buka kunci yang basi ikut ditutup. */
export const segarkanTenggat = (queryClient) => [
  'waka-deadline-list', 'waka-deadline-detail', 'waka-perangkat-guru-list', 'waka-perangkat-ringkasan', 'waka-perangkat-guru-detail',
  KUNCI_ANTREAN,
].forEach((kunci) => queryClient.invalidateQueries({ queryKey: [kunci] }));
