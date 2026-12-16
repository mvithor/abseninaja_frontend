import { useSelector } from 'react-redux';
import { Link as RouterLink, useParams } from 'react-router-dom';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/pengumuman/pengumuman.css';
import IkonGuru from 'src/apps/guru-sekolah/desain/IkonGuru';
import { RincianGuru } from 'src/apps/guru-sekolah/pengumuman/PengumumanGuru';
import { HALAMAN_PENGUMUMAN } from 'src/apps/pengumuman/dataPengumuman';
import { useRincianPengumuman } from 'src/apps/pengumuman/usePengumuman';

const PengumumanDetailPage = () => {
  const { id } = useParams();
  const timeZone = useSelector((state) => state.user?.timezone_sekolah);
  const q = useRincianPengumuman('guru', id);
  return (
    <HalamanKepsek judul="Rincian Pengumuman" keterangan="Rincian pengumuman sekolah">
      <div className="ct kx">
        <RouterLink to={HALAMAN_PENGUMUMAN.guru} className="kx-lk gr-kembali">
          <IkonGuru nama="cl" s={18} w={2} />
          Kembali ke pengumuman
        </RouterLink>
        <RincianGuru query={q} timeZone={timeZone} />
      </div>
    </HalamanKepsek>
  );
};

export default PengumumanDetailPage;
