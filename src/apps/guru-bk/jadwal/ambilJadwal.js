import axiosInstance from '../../../utils/axiosInstance';
import { BK_API } from '../../../components/pemetaan-siswa/pemetaanConfig';

/** GET /guru-bk/jadwal. Tanpa paginasi di server, jadi satu permintaan per rentang. */
export const ambilJadwal = async (params) => (await axiosInstance.get(`${BK_API}/jadwal`, { params })).data?.data || [];
