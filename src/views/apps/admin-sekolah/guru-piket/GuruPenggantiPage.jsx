import { useLocation, useSearchParams } from 'react-router-dom';
import { Box } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import HalamanPenggantian from 'src/apps/admin-sekolah/guru-piket/HalamanPenggantian';
import { tanggalSah } from 'src/apps/admin-sekolah/notifikasi/dataNotifikasiAdmin';

const GuruPenggantiPage = () => {
  // Tautan notifikasi (?tanggal=) membuka daftar pada tanggal itu; tiap klik memasang ulang halaman, juga bila sudah di sini.
  const [sp] = useSearchParams();
  const { key } = useLocation();
  const tanggal = tanggalSah(sp.get('tanggal'));
  return (
    <PageContainer title="Guru pengganti" description="Penggantian jam pelajaran">
      {/* Jarak bawah PanggungRute dihapus di sini, sama dengan halaman Pengumuman. */}
      <Box sx={{ mb: -5 }}>
        <HalamanPenggantian key={tanggal ? key : 'biasa'} tanggalAwal={tanggal ?? undefined} />
      </Box>
    </PageContainer>
  );
};

export default GuruPenggantiPage;
