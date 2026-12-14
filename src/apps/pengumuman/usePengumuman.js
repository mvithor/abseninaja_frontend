import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { kunciPengumuman, petakanDaftar, petakanRincian, tandaiDibacaDiDaftar, URL_PENGUMUMAN } from './dataPengumuman';

// Galat 4xx tidak berubah dengan dicoba ulang.
const retry = (n, err) => n < 2 && !String(err?.response?.status ?? '').startsWith('4');

const useUserId = () => useSelector((state) => state.user?.userId ?? null);

export const useDaftarPengumuman = (peran, halaman) => {
  const userId = useUserId();
  return useQuery({
    queryKey: [...kunciPengumuman(peran, userId), 'daftar', halaman],
    queryFn: async ({ signal }) => petakanDaftar((await axiosInstance.get(URL_PENGUMUMAN[peran], { params: { halaman }, signal })).data),
    enabled: Boolean(userId),
    staleTime: 30_000,
    retry,
    // Data halaman sebelumnya hanya dipertahankan untuk akun yang sama.
    placeholderData: (lama, kueriLama) => (kueriLama?.queryKey[2] === userId ? lama : undefined),
  });
};

export const useRincianPengumuman = (peran, id) => {
  const userId = useUserId();
  const qc = useQueryClient();
  return useQuery({
    queryKey: [...kunciPengumuman(peran, userId), 'rincian', id],
    queryFn: async ({ signal }) => {
      const rincian = petakanRincian((await axiosInstance.get(`${URL_PENGUMUMAN[peran]}/${encodeURIComponent(id)}`, { signal })).data);
      // Server sudah menandai dibaca: selaraskan daftar, dan untuk wali juga kotak masuk notifikasinya.
      qc.setQueriesData({ queryKey: [...kunciPengumuman(peran, userId), 'daftar'] }, (d) => tandaiDibacaDiDaftar(d, rincian.id));
      if (peran === 'wali') {
        qc.invalidateQueries({ queryKey: ['wali-mobile', 'notif'] });
        qc.invalidateQueries({ queryKey: ['wali-mobile', 'notif-summary'] });
      }
      return rincian;
    },
    enabled: Boolean(userId) && Boolean(id),
    staleTime: 30_000,
    retry,
  });
};
