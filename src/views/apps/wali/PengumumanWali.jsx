import { useSelector } from 'react-redux';
import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import { DaftarPengumuman } from 'src/apps/pengumuman/TampilanPengumuman';
import { HALAMAN_PENGUMUMAN } from 'src/apps/pengumuman/dataPengumuman';
import useHalamanUrl from 'src/apps/pengumuman/useHalamanUrl';
import { useDaftarPengumuman } from 'src/apps/pengumuman/usePengumuman';
import { JudulHalaman, KartuWali } from 'src/apps/wali/pantau/komponen';

const JARAK = { xs: 2, lg: 2.5 };

const PengumumanWali = () => {
  const timeZone = useSelector((state) => state.user?.timezone_sekolah);
  const [halaman, setHalaman] = useHalamanUrl();
  const q = useDaftarPengumuman('wali', halaman);
  return (
    <PageContainer title="Pengumuman · Orang Tua / Wali" description="Pengumuman dari sekolah">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, maxWidth: { lg: 820 }, mx: { lg: 'auto' }, width: '100%' }}>
        <JudulHalaman judul="Pengumuman" sub="Pengumuman resmi dari sekolah." />
        <KartuWali tunda={60}>
          <DaftarPengumuman query={q} halaman={halaman} onHalaman={setHalaman} dasar={HALAMAN_PENGUMUMAN.wali} timeZone={timeZone} />
        </KartuWali>
      </Box>
    </PageContainer>
  );
};

export default PengumumanWali;
