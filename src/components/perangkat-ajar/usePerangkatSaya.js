import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { GURU_API } from './perangkatAjarConfig';
import { bacaPerangkatSaya, KUNCI_PERANGKAT_SAYA } from './perangkatSaya';

const BELUM_DIMUAT = Object.freeze({ penugasan: [], lampiranWord: false });

const ambilPerangkatSaya = async (semesterId) => {
  const res = await axiosInstance.get(`${GURU_API}/perangkat-ajar`, {
    params: { semester_ajaran_id: semesterId },
  });
  return bacaPerangkatSaya(res.data);
};

export const usePerangkatSaya = (semesterId, opsi) => {
  const kueri = useQuery({
    ...opsi,
    queryKey: [KUNCI_PERANGKAT_SAYA, semesterId],
    queryFn: () => ambilPerangkatSaya(semesterId),
    enabled: !!semesterId,
  });
  const { penugasan: penugasanList, lampiranWord } = kueri.data ?? BELUM_DIMUAT;
  return { ...kueri, penugasanList, lampiranWord };
};
