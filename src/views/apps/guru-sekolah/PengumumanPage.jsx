import { useSelector } from 'react-redux';
import { Box, Card, CardContent, Typography } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import { DaftarPengumuman } from 'src/apps/pengumuman/TampilanPengumuman';
import { HALAMAN_PENGUMUMAN } from 'src/apps/pengumuman/dataPengumuman';
import useHalamanUrl from 'src/apps/pengumuman/useHalamanUrl';
import { useDaftarPengumuman } from 'src/apps/pengumuman/usePengumuman';

const PengumumanPage = () => {
  const timeZone = useSelector((state) => state.user?.timezone_sekolah);
  const [halaman, setHalaman] = useHalamanUrl();
  const q = useDaftarPengumuman('guru', halaman);
  return (
    <PageContainer title="Pengumuman" description="Pengumuman resmi dari sekolah">
      <Box component="header" sx={{ mb: 2.5 }}>
        <Typography component="h1" variant="h4" fontWeight={700}>Pengumuman</Typography>
        <Typography variant="body2" color="text.secondary">Pengumuman resmi dari sekolah.</Typography>
      </Box>
      <Card>
        <CardContent>
          <DaftarPengumuman query={q} halaman={halaman} onHalaman={setHalaman} dasar={HALAMAN_PENGUMUMAN.guru} timeZone={timeZone} />
        </CardContent>
      </Card>
    </PageContainer>
  );
};

export default PengumumanPage;
