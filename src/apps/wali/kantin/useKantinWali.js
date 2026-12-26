// Data halaman Kantin orang tua (/api/v1/wali/kantin, sesi web). Setiap kunci memuat id anak dan id akun; jawaban yang
// tidak menyebut anak yang diminta dibuang. Batas laju server: baca 60 dan tulis 10 per menit, jadi 4xx (termasuk 429)
// tidak diulang dan penulisan tidak pernah diulang otomatis.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { KUNCI_ANAK } from 'src/components/wali-data/useAnakWali';
import { anakTidakDitemukan, bolehUlang, jedaUlang, ROLE_WALI } from 'src/components/wali-data/waliConfig';
import { KANTIN_WALI_API, milikAnak } from './dataKantin';

const AKAR = 'wali-kantin';

const useAkun = () => ({
  userId: useSelector((state) => state.user?.userId ?? null),
  wali: useSelector((state) => state.user?.role === ROLE_WALI),
});

const ambil = async (siswaId, jalur, params) => {
  const r = await axiosInstance.get(`${KANTIN_WALI_API}/anak/${siswaId}${jalur}`, { params });
  return milikAnak(r.data?.data, siswaId);
};

const DASAR = { staleTime: 30_000, retry: (n, err) => !err?.anakLain && bolehUlang(n, err), retryDelay: jedaUlang };

/** Saldo, pemakaian hari ini, sisa batas, dan hak ubah batas satu anak. */
export const useDompetAnak = (siswaId) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'dompet', siswaId, userId],
    queryFn: () => ambil(siswaId, '/dompet'),
    enabled: wali && Boolean(siswaId),
  });
};

export const useRiwayatKantin = (siswaId, params, { aktif = true } = {}) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'riwayat', siswaId, params, userId],
    queryFn: () => ambil(siswaId, '/transaksi', params),
    enabled: wali && Boolean(siswaId) && aktif,
    // Halaman sebelumnya hanya ditahan selagi memuat bila milik anak dan akun yang sama.
    placeholderData: (data, kueri) => (kueri?.queryKey?.[2] === siswaId && kueri.queryKey.at(-1) === userId ? data : undefined),
  });
};

export const useTransaksiKantin = (siswaId, id) => {
  const { userId, wali } = useAkun();
  return useQuery({
    ...DASAR,
    queryKey: [AKAR, 'transaksi', siswaId, id, userId],
    queryFn: () => ambil(siswaId, `/transaksi/${id}`),
    enabled: wali && Boolean(siswaId) && Boolean(id),
  });
};

/**
 * Mengubah batas harian. Jawaban PUT tidak pernah dipasang di cache (`punya_pin` di sana keliru dan bidangnya tidak
 * lengkap): apa pun hasilnya, termasuk yang tidak pasti, dompet diambil ulang dari server.
 */
export const useAturBatas = (siswaId) => {
  const klien = useQueryClient();
  // Muat ulang tidak pernah ditunggu: GET yang lambat atau diulang tidak boleh menahan hasil simpan di dialog.
  const muatDompet = () => { klien.invalidateQueries({ queryKey: [AKAR, 'dompet', siswaId] }); };
  return useMutation(jagaMutasiSesi({
    mutationKey: [AKAR, 'batas', siswaId],
    mutationFn: async (badan) => (await axiosInstance.put(`${KANTIN_WALI_API}/anak/${siswaId}/limit`, badan)).data,
    onSuccess: muatDompet,
    onError: (err) => {
      muatDompet();
      if (anakTidakDitemukan(err)) klien.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
  }));
};
