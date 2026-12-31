import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { HEADER_FITUR } from './finalisasiPerangkat';
import { GURU_API } from './perangkatAjarConfig';
import { bacaPerangkatSaya, KUNCI_PERANGKAT_SAYA } from './perangkatSaya';

const BELUM_DIMUAT = Object.freeze({ penugasan: [], lampiranWord: false, finalisasi: false });

const ambilPerangkatSaya = async (semesterId) => {
  const res = await axiosInstance.get(`${GURU_API}/perangkat-ajar`, {
    params: { semester_ajaran_id: semesterId },
    headers: HEADER_FITUR,
  });
  return bacaPerangkatSaya(res.data);
};

// 401, 403, 404, dan 429 adalah jawaban, bukan gangguan sesaat: tidak diulang otomatis.
const ulangiBilaGangguan = (jumlah, galat) => ![401, 403, 404, 429].includes(galat?.response?.status) && jumlah < 1;

export const usePerangkatSaya = (semesterId, opsi) => {
  const kueri = useQuery({
    retry: ulangiBilaGangguan,
    ...opsi,
    queryKey: [KUNCI_PERANGKAT_SAYA, semesterId],
    queryFn: () => ambilPerangkatSaya(semesterId),
    enabled: !!semesterId,
  });
  const { penugasan: penugasanList, lampiranWord, finalisasi } = kueri.data ?? BELUM_DIMUAT;
  return { ...kueri, penugasanList, lampiranWord, finalisasi };
};
