import { Box, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';

import PageContainer from 'src/components/container/PageContainer';
import { masukBertahap } from 'src/components/glass/glassGaya';
import AlertBanner from 'src/components/dashboards-admin-sekolah/AlertBanner';
import DashboardHeader from 'src/components/dashboards-admin-sekolah/DashboardHeader';
import RingkasanKehadiran from 'src/components/dashboards-admin-sekolah/RingkasanKehadiran';
import AbsensiMapelPerSesi from 'src/components/dashboards-admin-sekolah/AbsensiMapelPerSesi';
import PerizinanSiswaWidget from 'src/components/dashboards-admin-sekolah/PerizinanSiswaWidget';
import PerizinanPegawaiWidget from 'src/components/dashboards-admin-sekolah/PerizinanPegawaiWidget';
import StatistikSekolah from 'src/components/dashboards-admin-sekolah/StatistikSekolah';
import TrenKehadiran from 'src/components/dashboards-admin-sekolah/TrenKehadiran';
import AlphaPerKelas from 'src/components/dashboards-admin-sekolah/AlphaPerKelas';
import ComplianceMapelGuru from 'src/components/dashboards-admin-sekolah/ComplianceMapelGuru';

// Jarak antar kartu: 16px di layar sempit, 24px mulai 900px (sama dengan dashboard Waka/BK).
const JARAK = { xs: 2, md: 3 };

const hitungIsLewat = (jamSelesai) => {
  if (!jamSelesai) return false;
  const [h, m] = jamSelesai.split(':').map(Number);
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes() > h * 60 + m;
};

const fetchPerizinanSiswa = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/perizinan-siswa');
  return Array.isArray(res.data.data) ? res.data.data : [];
};

const fetchPerizinanPegawai = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/perizinan-pegawai');
  return Array.isArray(res.data.data) ? res.data.data : [];
};

const fetchCompliance = async () => {
  const res = await axiosInstance.get('/api/v1/admin-sekolah/monitoring/compliance-mapel-guru');
  return Array.isArray(res.data.per_waktu) ? res.data.per_waktu : [];
};

const AdminSekolah = () => {

  const { data: perizinanSiswa = [] } = useQuery({
    queryKey: ['perizinanSiswa'],
    queryFn: fetchPerizinanSiswa,
    staleTime: 30000,
  });

  const { data: perizinanPegawai = [] } = useQuery({
    queryKey: ['perizinanPegawai'],
    queryFn: fetchPerizinanPegawai,
    staleTime: 30000,
  });

  const { data: complianceSlots = [] } = useQuery({
    queryKey: ['complianceMapelGuru'],
    queryFn: fetchCompliance,
    staleTime: 60000,
    retry: false,
  });

  const siswaCount = perizinanSiswa.filter((d) => d.status === 'Menunggu').length;
  const pegawaiCount = perizinanPegawai.filter((d) => d.status === 'Menunggu').length;
  const mapelBelumDiisiCount = complianceSlots
    .filter((s) => hitungIsLewat(s.jam_selesai) && (s.belum_diisi ?? 0) > 0)
    .reduce((sum, s) => sum + (s.belum_diisi ?? 0), 0);
  const pendingTotal = siswaCount + pegawaiCount;

  return (
    <PageContainer title="Dashboard Admin Sekolah" description="Dashboard Admin Sekolah">
      {/* Header: sapaan, tanggal, status WA, aksi cepat (panel kaca) */}
      <DashboardHeader pendingCount={pendingTotal} />

      {/* Tindakan yang menunggu (hanya tampil bila ada) */}
      <AlertBanner
        perizinanSiswaCount={siswaCount}
        perizinanPegawaiCount={pegawaiCount}
        mapelBelumDiisiCount={mapelBelumDiisiCount}
      />

      <Box sx={masukBertahap(60)}>
        <RingkasanKehadiran />
      </Box>

      {/* Baris utama: tabel mapel (kiri) + perizinan & statistik (kanan) */}
      <Grid container spacing={JARAK} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, lg: 7 }} sx={masukBertahap(380)}>
          <AbsensiMapelPerSesi />
        </Grid>

        <Grid size={{ xs: 12, lg: 5 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: JARAK }}>
            <Box sx={masukBertahap(440)}>
              <PerizinanSiswaWidget />
            </Box>
            <Box sx={masukBertahap(500)}>
              <PerizinanPegawaiWidget />
            </Box>
            <Box sx={masukBertahap(560)}>
              <StatistikSekolah />
            </Box>
          </Box>
        </Grid>
      </Grid>

      {/* Judul bagian tren */}
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.5, mb: 2, ...masukBertahap(600) }}>
        <Typography variant="h5" component="h2">
          Tren &amp; Analisis
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Data referensi harian
        </Typography>
      </Box>

      {/* Grid 3 kolom seimbang: tren kehadiran | alpha per kelas | compliance guru */}
      <Grid container spacing={JARAK}>
        <Grid size={{ xs: 12, md: 4 }} sx={masukBertahap(660)}>
          <TrenKehadiran />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }} sx={masukBertahap(720)}>
          <AlphaPerKelas />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }} sx={masukBertahap(780)}>
          <ComplianceMapelGuru />
        </Grid>
      </Grid>
    </PageContainer>
  );
};

export default AdminSekolah;