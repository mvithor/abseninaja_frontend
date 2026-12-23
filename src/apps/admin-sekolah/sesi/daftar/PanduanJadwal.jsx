// Belum ada jadwal pelajaran (.su). Tanda "Selesai" dibaca dari sumber penyiapan dasbor; permintaannya hanya terjadi
// pada keadaan ini, satu kali.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../../../../utils/axiosInstance.js';
import { sesiAdminAktif } from '../../opsiDaftarIzin.js';
import { hormati429 } from '../../dasbor/sumber/muat.js';
import { ambilPenyiapan } from '../../dasbor/sumber/penyiapan.js';
import { AKAR_KUNCI_SESI } from '../api.js';
import { susunPanduan } from './susunPanduan.jsx';

const PanduanJadwal = () => {
  const userId = useSelector((state) => state.user?.userId);
  const sekolahId = useSelector((state) => state.user?.sekolahId);
  const aktif = useSelector((state) => sesiAdminAktif(state.user));
  const { data } = useQuery({
    queryKey: [AKAR_KUNCI_SESI, userId, sekolahId, 'penyiapan'],
    queryFn: hormati429('sesi:penyiapan', () => ambilPenyiapan(axiosInstance)),
    enabled: aktif,
    refetchOnMount: 'always',
    retry: false,
  });

  return susunPanduan(data);
};

export default PanduanJadwal;
