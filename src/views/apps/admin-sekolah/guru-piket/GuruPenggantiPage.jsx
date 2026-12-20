import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import HalamanPenggantian from 'src/apps/admin-sekolah/guru-piket/HalamanPenggantian';

const GuruPenggantiPage = () => (
  <PageContainer title="Guru pengganti" description="Penggantian jam pelajaran">
    {/* Jarak bawah PanggungRute dihapus di sini, sama dengan halaman Pengumuman. */}
    <Box sx={{ mb: -5 }}>
      <HalamanPenggantian />
    </Box>
  </PageContainer>
);

export default GuruPenggantiPage;
