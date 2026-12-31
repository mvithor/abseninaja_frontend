import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import { RincianPengumuman } from 'src/apps/pengumuman/TampilanPengumuman';
import { HALAMAN_PENGUMUMAN } from 'src/apps/pengumuman/dataPengumuman';
import { useRincianPengumuman } from 'src/apps/pengumuman/usePengumuman';
import { JudulHalaman, KartuWali } from 'src/apps/wali/pantau/komponen';

const JARAK = { xs: 2, lg: 2.5 };

const PengumumanDetailWali = () => {
  const { id } = useParams();
  const timeZone = useSelector((state) => state.user?.timezone_sekolah);
  const q = useRincianPengumuman('wali', id);
  return (
    <PageContainer title="Rincian Pengumuman · Orang Tua / Wali" description="Rincian pengumuman sekolah">
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: JARAK, maxWidth: { lg: 820 }, mx: { lg: 'auto' }, width: '100%' }}>
        <JudulHalaman judul="Rincian pengumuman" kembali={HALAMAN_PENGUMUMAN.wali} />
        <KartuWali tunda={60}>
          <RincianPengumuman query={q} timeZone={timeZone} />
        </KartuWali>
      </Box>
    </PageContainer>
  );
};

export default PengumumanDetailWali;
