import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import HalamanJadwalPiket from 'src/apps/admin-sekolah/guru-piket/HalamanJadwalPiket';

const JadwalGuruPiketPage = () => (
  <PageContainer title="Guru piket" description="Jadwal guru piket sekolah">
    {/* Jarak bawah PanggungRute dihapus di sini, sama dengan halaman Pengumuman. */}
    <Box sx={{ mb: -5 }}>
      <HalamanJadwalPiket />
    </Box>
  </PageContainer>
);

export default JadwalGuruPiketPage;
