import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import HalamanSesi from 'src/apps/admin-sekolah/sesi/HalamanSesi';
import { KonteksPortalSesi, PORTAL_SESI_ADMIN } from 'src/apps/admin-sekolah/sesi/konteksPortal';

const SesiMengajarPage = () => (
  <PageContainer title="Sesi Mengajar" description="Sesi mengajar harian dan pengisian absensi oleh guru">
    {/* Jarak bawah PanggungRute dihapus di sini, sama dengan dasbor: desain memakai 48 px dari ruang halaman. */}
    <Box sx={{ mb: -5 }}>
      <KonteksPortalSesi.Provider value={PORTAL_SESI_ADMIN}>
        <HalamanSesi />
      </KonteksPortalSesi.Provider>
    </Box>
  </PageContainer>
);

export default SesiMengajarPage;
