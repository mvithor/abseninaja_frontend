import { useSelector } from 'react-redux';
import { Link as RouterLink, useParams } from 'react-router-dom';
import { Button, Card, CardContent } from '@mui/material';
import { IconArrowLeft } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { RincianPengumuman } from 'src/apps/pengumuman/TampilanPengumuman';
import { HALAMAN_PENGUMUMAN } from 'src/apps/pengumuman/dataPengumuman';
import { useRincianPengumuman } from 'src/apps/pengumuman/usePengumuman';

const PengumumanDetailPage = () => {
  const { id } = useParams();
  const timeZone = useSelector((state) => state.user?.timezone_sekolah);
  const q = useRincianPengumuman('guru', id);
  return (
    <PageContainer title="Rincian Pengumuman" description="Rincian pengumuman sekolah">
      <Button component={RouterLink} to={HALAMAN_PENGUMUMAN.guru} startIcon={<IconArrowLeft size={18} />} sx={{ mb: 2 }}>
        Kembali ke pengumuman
      </Button>
      <Card>
        <CardContent>
          <RincianPengumuman query={q} timeZone={timeZone} />
        </CardContent>
      </Card>
    </PageContainer>
  );
};

export default PengumumanDetailPage;
