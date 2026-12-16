import { useSelector } from 'react-redux';
import HalamanKepsek from 'src/apps/kepala-sekolah/desain/HalamanKepsek';
import 'src/apps/kepala-sekolah/desain/kx.css';
import 'src/apps/kepala-sekolah/desain/kx2.css';
import 'src/apps/kepala-sekolah/desain/ph.css';
import 'src/apps/guru-sekolah/desain/guru.css';
import 'src/apps/guru-sekolah/pengumuman/pengumuman.css';
import { DaftarGuru } from 'src/apps/guru-sekolah/pengumuman/PengumumanGuru';
import { HALAMAN_PENGUMUMAN } from 'src/apps/pengumuman/dataPengumuman';
import useHalamanUrl from 'src/apps/pengumuman/useHalamanUrl';
import { useDaftarPengumuman } from 'src/apps/pengumuman/usePengumuman';

const PengumumanPage = () => {
  const timeZone = useSelector((state) => state.user?.timezone_sekolah);
  const [halaman, setHalaman] = useHalamanUrl();
  const q = useDaftarPengumuman('guru', halaman);
  return (
    <HalamanKepsek judul="Pengumuman" keterangan="Pengumuman resmi dari sekolah">
      <div className="ct kx">
        <div className="kepala">
          <div>
            <h1 className="ju">Pengumuman</h1>
            <div className="kx-sub"><span>Pengumuman resmi dari sekolah.</span></div>
          </div>
        </div>
        <DaftarGuru query={q} halaman={halaman} onHalaman={setHalaman} dasar={HALAMAN_PENGUMUMAN.guru} timeZone={timeZone} />
      </div>
    </HalamanKepsek>
  );
};

export default PengumumanPage;
