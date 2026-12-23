// Ringkasan gabungan server (/api/v1/wali/beranda): satu permintaan untuk semua anak dan satu kunci cache, dipakai Beranda
// dan halaman lain. Jumlah permintaannya tidak mengikuti jumlah anak.
import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { ROLE_WALI, WALI_API } from 'src/components/wali-data/waliConfig';
import { bacaAgregat } from './dataBeranda';

const SEGAR_AGREGAT = 5 * 60_000;

/** Ringkasan gabungan server. 404 berarti server belum punya rutenya: disimpan sebagai null dan tidak dicoba lagi. */
export const useAgregat = (ambil) => {
  const userId = useSelector((state) => state.user?.userId ?? null);
  const wali = useSelector((state) => state.user?.role === ROLE_WALI);
  const q = useQuery({
    queryKey: ['wali-beranda', userId],
    queryFn: async () => {
      try {
        return (await axiosInstance.get(`${WALI_API}/beranda`)).data ?? null;
      } catch (err) {
        if (err?.response?.status === 404) return null;
        throw err;
      }
    },
    enabled: wali && ambil,
    staleTime: (kueri) => (kueri.state.data === null ? Infinity : SEGAR_AGREGAT),
    retry: false,
  });
  return { q, menunggu: wali && ambil && q.isPending };
};

/** Wali kelas dan izin menunggu per siswa_id. Kosong selama memuat, saat gagal, dan di server tanpa rutenya. */
export const useRingkasanAnak = ({ ambil = true } = {}) => {
  const { q } = useAgregat(ambil);
  return useMemo(() => bacaAgregat(q.data), [q.data]);
};
