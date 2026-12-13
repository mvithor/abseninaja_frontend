import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, Skeleton, Typography } from '@mui/material';
import { IconAlertTriangle, IconCircleCheck, IconFileUpload, IconHourglass } from '@tabler/icons-react';
import Grid from '@mui/material/Grid';
import { useSelector } from 'react-redux';
import PageContainer from 'src/components/container/PageContainer';
import Alerts from 'src/components/alerts/Alerts';
import RingkasanPerangkatAjarCard from 'src/components/dashboard-guru-sekolah/RingkasanPerangkatAjarCard';
import PerluTindakanCard from 'src/components/dashboard-guru-sekolah/PerluTindakanCard';
import DeadlineMendatangCard from 'src/components/dashboard-guru-sekolah/DeadlineMendatangCard';
import AgendaTerdekatCard from 'src/components/dashboard-guru-sekolah/AgendaTerdekatCard';
import PersetujuanGaugeCard from 'src/components/dashboard-guru-sekolah/PersetujuanGaugeCard';
import KpiTile from 'src/components/dashboard-guru-bk/KpiTile';
import PanggungGlass from 'src/components/glass/PanggungGlass';
import { masukBertahap } from 'src/components/glass/glassGaya';
import { salam } from 'src/components/glass/gayaDasbor';
import { ringkasPerangkatSaya } from 'src/components/dashboard-guru-sekolah/ringkasPerangkatSaya';
import UnggahPerangkatAjarDialog from 'src/apps/guru-sekolah/perangkat-ajar/UnggahPerangkatAjarDialog';
import { useSemesterTerpilih, labelSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { usePerangkatSaya } from 'src/components/perangkat-ajar/usePerangkatSaya';
import { GURU_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { adalahTanpaSemesterAktif } from 'src/utils/semesterKosong';

const URL_PERANGKAT_AJAR = '/dashboard/guru-sekolah/perangkat-ajar';
// Jarak antar kartu: 20px desktop, 16px di bawah 900px (sama dengan dashboard Waka & BK).
const JARAK = { xs: 2, md: 2.5 };

const DashboardGuruSekolah = () => {
  const user = useSelector((state) => state.user);
  const navigate = useNavigate();
  const timezone = useSchoolTimezone();
  const [success, setSuccess] = useState('');
  const [targetUnggah, setTargetUnggah] = useState(null);

  const {
    options: semesterOptions,
    semesterId,
    isLoading: isSemesterLoading,
    isError: isSemesterError,
    error: semesterError,
    refetch: refetchSemester,
  } = useSemesterTerpilih(GURU_API);
  const semester = semesterOptions.find((s) => s.id === semesterId);

  const { penugasanList, lampiranWord, isLoading, isError, error, refetch } = usePerangkatSaya(semesterId);

  const ringkasan = useMemo(() => ringkasPerangkatSaya(penugasanList), [penugasanList]);
  const keHalamanPerangkat = () => navigate(`${URL_PERANGKAT_AJAR}${semesterId ? `?semester=${semesterId}` : ''}`);

  const handleUnggahSukses = (msg) => {
    setTargetUnggah(null);
    setSuccess(msg);
    setTimeout(() => setSuccess(''), 4000);
  };

  const memuat = isLoading || isSemesterLoading;
  // Libur semester: daftar semester kosong (200) atau rute menjawab 400 SEMESTER_AKTIF_BELUM_DIATUR.
  // Galat lain pada daftar semester (500/jaringan) tetap galat dengan muat ulang, bukan keadaan kosong.
  const semesterKosong =
    adalahTanpaSemesterAktif(semesterError) ||
    (!isSemesterError && !semesterId) ||
    (isError && adalahTanpaSemesterAktif(error));

  return (
    <PageContainer title="Dashboard Guru Sekolah" description="Dashboard Guru Sekolah">
      <Box sx={{ pb: 5 }}>
        <PanggungGlass>
          {/* Header: sapaan + konteks semester (tanpa panel, seperti referensi dashboard) */}
          <Box sx={{ mb: 3, px: { xs: 0.5, md: 1 }, ...masukBertahap(0) }}>
            <Typography component="h1" sx={{ fontSize: { xs: '1.5rem', md: '1.875rem' }, fontWeight: 600, letterSpacing: '-0.02em' }}>
              {salam(timezone)}, {user?.name || 'Guru'}!
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              Pantau dan lengkapi perangkat ajar untuk {semester ? labelSemester(semester) : 'semester aktif'}.
            </Typography>
          </Box>

          <Alerts success={success} />

          {memuat ? (
            <Grid container spacing={JARAK}>
              <Grid size={{ xs: 12, lg: 8 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: JARAK, mb: JARAK }}>
                  {[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="rounded" height={200} sx={{ borderRadius: '12px' }} />)}
                </Box>
                <Skeleton variant="rounded" height={460} sx={{ borderRadius: '12px' }} />
              </Grid>
              <Grid size={{ xs: 12, lg: 4 }}>
                <Skeleton variant="rounded" height={420} sx={{ borderRadius: '12px', mb: JARAK }} />
                <Skeleton variant="rounded" height={420} sx={{ borderRadius: '12px' }} />
              </Grid>
            </Grid>
          ) : semesterKosong ? (
            <SemesterKosong peran="guru" />
          ) : isSemesterError ? (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={() => refetchSemester()}>Coba lagi</Button>}
            >
              {semesterError?.response?.data?.msg || 'Daftar semester gagal dimuat.'}
            </Alert>
          ) : isError ? (
            <Alert
              severity="error"
              action={<Button color="inherit" size="small" onClick={() => refetch()}>Coba lagi</Button>}
            >
              {error?.response?.data?.msg || 'Data perangkat ajar gagal dimuat.'}
            </Alert>
          ) : penugasanList.length === 0 ? (
            <Alert severity="info">
              Belum ada penugasan mapel di semester aktif, jadi belum ada perangkat ajar yang perlu dikumpulkan.
            </Alert>
          ) : (
            <Grid container spacing={JARAK}>
              {/* Kolom kiri: KPI, grafik progres per jenis, daftar perlu tindakan */}
              <Grid size={{ xs: 12, lg: 8 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: JARAK }}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                      gap: JARAK,
                      ...Object.fromEntries([0, 1, 2, 3].map((i) => [`& > :nth-of-type(${i + 1})`, masukBertahap(80 + i * 70)])),
                    }}
                  >
                    {[
                      { icon: IconFileUpload, label: 'Belum diunggah', nilai: ringkasan.jumlah.belum_unggah, perhatian: true },
                      { icon: IconAlertTriangle, label: 'Perlu revisi', nilai: ringkasan.jumlah.perlu_revisi, perhatian: true },
                      { icon: IconHourglass, label: 'Menunggu validasi', nilai: ringkasan.jumlah.menunggu_validasi },
                      { icon: IconCircleCheck, label: 'Disetujui', nilai: ringkasan.jumlah.disetujui },
                    ].map((t) => (
                      <KpiTile key={t.label} {...t} onClick={keHalamanPerangkat} />
                    ))}
                  </Box>
                  <Box sx={masukBertahap(380)}>
                    <RingkasanPerangkatAjarCard
                      ringkasan={ringkasan}
                      semesterLabel={semester ? labelSemester(semester) : undefined}
                      onLihatSemua={keHalamanPerangkat}
                    />
                  </Box>
                  <Box sx={masukBertahap(520)}>
                    <PerluTindakanCard
                      items={ringkasan.perluTindakan}
                      timezone={timezone}
                      onUnggah={(penugasan, dokumen) => setTargetUnggah({ penugasan, dokumen })}
                      onLihatSemua={keHalamanPerangkat}
                    />
                  </Box>
                </Box>
              </Grid>

              {/* Kolom kanan: tenggat terdekat + gauge persetujuan */}
              <Grid size={{ xs: 12, lg: 4 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))', lg: '1fr' }, gap: JARAK }}>
                  <Box sx={masukBertahap(300)}>
                    <DeadlineMendatangCard items={ringkasan.deadlineMendatang} timezone={timezone} onLihatSemua={keHalamanPerangkat} />
                  </Box>
                  <Box sx={masukBertahap(460)}>
                    <PersetujuanGaugeCard ringkasan={ringkasan} />
                  </Box>
                </Box>
              </Grid>
            </Grid>
          )}

          {/* Di luar cabang di atas agar tetap tampil saat semester kosong atau belum ada penugasan. */}
          <Box sx={{ mt: JARAK }}>
            <AgendaTerdekatCard />
          </Box>
        </PanggungGlass>
      </Box>

      {targetUnggah && (
        <UnggahPerangkatAjarDialog
          key={`${targetUnggah.penugasan.id}-${targetUnggah.dokumen.jenis?.kode}`}
          target={targetUnggah}
          lampiranWord={lampiranWord}
          onClose={() => setTargetUnggah(null)}
          onSuccess={handleUnggahSukses}
        />
      )}
    </PageContainer>
  );
};

export default DashboardGuruSekolah;
