import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import HalamanPengumuman from 'src/apps/admin-sekolah/pengumuman/HalamanPengumuman';

const PengumumanList = () => (
  <PageContainer title="Pengumuman" description="Pengumuman sekolah untuk wali murid, murid, dan guru">
    {/* Jarak bawah PanggungRute dihapus di sini, sama dengan dasbor: desain memakai 48 px dari ruang halaman. */}
    <Box sx={{ mb: -5 }}>
      <HalamanPengumuman />
    </Box>
  </PageContainer>
);

export default PengumumanList;
