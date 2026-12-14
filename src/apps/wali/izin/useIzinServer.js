import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { petakanDaftarIzin, petakanRincianIzin, urlIzin } from './dataIzin';

// Rute web wali (`/api/v1/wali`), memakai sesi web, bukan sesi pemantauan mobile.

const retry = (n, err) => n < 2 && !String(err?.response?.status ?? '').startsWith('4');

const useUserId = () => useSelector((state) => state.user?.userId ?? null);

// Status bisa berubah kapan saja oleh sekolah: selalu diambil ulang saat halaman dibuka.
const OPSI = { retry, staleTime: 30_000, refetchOnMount: 'always' };

export const useDaftarIzin = (siswaId) => {
  const userId = useUserId();
  return useQuery({
    ...OPSI,
    queryKey: ['wali-izin', userId, siswaId, 'daftar'],
    queryFn: async ({ signal }) => petakanDaftarIzin((await axiosInstance.get(urlIzin(siswaId), { signal })).data),
    enabled: Boolean(userId && siswaId),
  });
};

export const useRincianIzin = (siswaId, izinId) => {
  const userId = useUserId();
  return useQuery({
    ...OPSI,
    queryKey: ['wali-izin', userId, siswaId, 'rincian', izinId],
    queryFn: async ({ signal }) =>
      petakanRincianIzin((await axiosInstance.get(`${urlIzin(siswaId)}/${encodeURIComponent(izinId)}`, { signal })).data),
    enabled: Boolean(userId && siswaId && izinId),
  });
};
