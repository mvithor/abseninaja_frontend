import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { rekamSesi } from 'src/utils/cacheSesi';
import { KUNCI_NOTIFIKASI } from 'src/apps/guru-sekolah/notifikasi/dataNotifikasi';
import { kunciPengumuman, petakanDaftar, petakanRincian, tandaiDibacaDiDaftar, URL_PENGUMUMAN } from './dataPengumuman';

// Galat 4xx tidak berubah dengan dicoba ulang.
const retry = (n, err) => n < 2 && !String(err?.response?.status ?? '').startsWith('4');

const useAkun = (peran) => {
  const userId = useSelector((state) => state.user?.userId ?? null);
  const sekolahId = useSelector((state) => state.user?.sekolahId ?? null);
  return { userId, awalan: kunciPengumuman(peran, userId, sekolahId) };
};

// Pengumuman bisa ditarik kapan saja: selalu diperiksa ulang saat halaman dibuka.
const OPSI = { retry, staleTime: 30_000, refetchOnMount: 'always' };

export const useDaftarPengumuman = (peran, halaman) => {
  const { userId, awalan } = useAkun(peran);
  return useQuery({
    ...OPSI,
    queryKey: [...awalan, 'daftar', halaman],
    queryFn: async ({ signal }) => petakanDaftar((await axiosInstance.get(URL_PENGUMUMAN[peran], { params: { halaman }, signal })).data),
    enabled: Boolean(userId),
    // Data halaman sebelumnya hanya dipertahankan untuk peran, akun, dan sekolah yang sama.
    placeholderData: (lama, kueriLama) => (awalan.every((bagian, i) => kueriLama?.queryKey[i] === bagian) ? lama : undefined),
  });
};

export const useRincianPengumuman = (peran, id) => {
  const { userId, awalan } = useAkun(peran);
  const qc = useQueryClient();
  return useQuery({
    ...OPSI,
    queryKey: [...awalan, 'rincian', id],
    queryFn: async ({ signal }) => {
      const masihSah = rekamSesi();
      const rincian = petakanRincian((await axiosInstance.get(`${URL_PENGUMUMAN[peran]}/${encodeURIComponent(id)}`, { signal })).data);
      // Sesi berganti selagi menunggu: jawaban ini tidak boleh menyentuh cache akun yang baru.
      if (!masihSah()) return rincian;
      // Server sudah menandai dibaca: selaraskan daftar dan kotak masuk notifikasi peran itu.
      qc.setQueriesData({ queryKey: [...awalan, 'daftar'] }, (d) => tandaiDibacaDiDaftar(d, rincian.id));
      if (peran === 'wali') {
        qc.invalidateQueries({ queryKey: ['wali-mobile', 'notif'] });
        qc.invalidateQueries({ queryKey: ['wali-mobile', 'notif-summary'] });
      }
      if (peran === 'guru') qc.invalidateQueries({ queryKey: [KUNCI_NOTIFIKASI] });
      return rincian;
    },
    enabled: Boolean(userId) && Boolean(id),
  });
};
