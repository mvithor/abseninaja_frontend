import { WAKA_API } from '../../../../components/perangkat-ajar/perangkatAjarConfig.js';
import axiosInstance from '../../../../utils/axiosInstance.js';

/** Rincian satu guru; dipakai halaman rincian dan dialog validasi, dengan kunci kueri yang sama. */
export const ambilDetailGuru = async (guruId, semesterId) => {
  const res = await axiosInstance.get(`${WAKA_API}/perangkat-ajar/guru/${guruId}`, {
    params: { semester_ajaran_id: semesterId },
  });
  return res.data?.data || null;
};

export const KUNCI_DETAIL_GURU = 'waka-perangkat-guru-detail';
