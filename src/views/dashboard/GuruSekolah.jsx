import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { useSelector } from 'react-redux';
import PageContainer from 'src/components/container/PageContainer';
import Alerts from 'src/components/alerts/Alerts';
import RingkasanPerangkatAjarCard from 'src/components/dashboard-guru-sekolah/RingkasanPerangkatAjarCard';
import PerluTindakanCard from 'src/components/dashboard-guru-sekolah/PerluTindakanCard';
import DeadlineMendatangCard from 'src/components/dashboard-guru-sekolah/DeadlineMendatangCard';
import AgendaTerdekatCard from 'src/components/dashboard-guru-sekolah/AgendaTerdekatCard';
import { ringkasPerangkatSaya } from 'src/components/dashboard-guru-sekolah/ringkasPerangkatSaya';
import UnggahPerangkatAjarDialog from 'src/apps/guru-sekolah/perangkat-ajar/UnggahPerangkatAjarDialog';
import { useSemesterTerpilih, labelSemester } from 'src/components/perangkat-ajar/useSemesterTerpilih';
import { usePerangkatSaya } from 'src/components/perangkat-ajar/usePerangkatSaya';
import { GURU_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import SemesterKosong from 'src/components/semester-kosong/SemesterKosong';
import { adalahTanpaSemesterAktif } from 'src/utils/semesterKosong';

const URL_PERANGKAT_AJAR = '/dashboard/guru-sekolah/perangkat-ajar';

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
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4">Selamat datang, {user?.name || 'Guru'}</Typography>
        <Typography variant="body1" color="text.secondary">
          Pantau dan lengkapi perangkat ajar untuk {semester ? labelSemester(semester) : 'semester aktif'}.
        </Typography>
      </Box>

      <Alerts success={success} />

      {memuat ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 240 }}>
          <CircularProgress />
        </Box>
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
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 8 }}>
            <RingkasanPerangkatAjarCard
              ringkasan={ringkasan}
              semesterLabel={semester ? labelSemester(semester) : undefined}
              onLihatSemua={keHalamanPerangkat}
            />
          </Grid>
          <Grid size={{ xs: 12, lg: 4 }}>
            <DeadlineMendatangCard items={ringkasan.deadlineMendatang} timezone={timezone} />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <PerluTindakanCard
              items={ringkasan.perluTindakan}
              timezone={timezone}
              onUnggah={(penugasan, dokumen) => setTargetUnggah({ penugasan, dokumen })}
              onLihatSemua={keHalamanPerangkat}
            />
          </Grid>
        </Grid>
      )}

      {/* Di luar cabang di atas agar tetap tampil saat semester kosong atau belum ada penugasan. */}
      <Grid container spacing={3} sx={{ mt: 0 }}>
        <Grid size={{ xs: 12 }} sx={{ mt: 3 }}>
          <AgendaTerdekatCard />
        </Grid>
      </Grid>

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
