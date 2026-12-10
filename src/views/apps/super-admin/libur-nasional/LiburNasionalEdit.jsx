import { useSelector } from 'react-redux';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import axiosInstance from 'src/utils/axiosInstance';
import LiburForm from 'src/apps/super-admin/libur-nasional/LiburForm';
import { ambilLiburNasional, kunciLiburNasional, ulangiMuat } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import { URL_LIBUR_NASIONAL } from 'src/apps/agenda-akademik/rute';

// Kontrak tidak punya ambil satu libur: diambil daftar tahunnya (`?tahun=`) lalu dicari id-nya.
const LiburNasionalEdit = () => {
  const { id } = useParams();
  const tahun = Number(new URLSearchParams(useLocation().search).get('tahun'));
  const navigate = useNavigate();
  const userId = useSelector((state) => state.user.userId);
  const { data, isError, error } = useQuery({
    queryKey: kunciLiburNasional(userId, tahun),
    queryFn: () => ambilLiburNasional(axiosInstance, tahun),
    retry: ulangiMuat,
    enabled: tahun > 0,
  });
  const libur = data?.find((l) => String(l.id) === id);

  return (
    <PageContainer title="Edit Libur Nasional" description="Edit Libur Nasional">
      <ParentCard title="Form Edit Libur Nasional">
        {libur ? (
          <LiburForm key={`${userId}-${libur.id}`} userId={userId} libur={libur} />
        ) : isError || data || !(tahun > 0) ? (
          <Alert
            severity="error"
            action={<Button color="inherit" size="small" onClick={() => navigate(URL_LIBUR_NASIONAL)}>Ke daftar</Button>}
          >
            {isError ? error.message : 'Libur ini tidak ditemukan.'}
          </Alert>
        ) : (
          <Box display="flex" justifyContent="center" alignItems="center" height="40px">
            <CircularProgress aria-label="Memuat libur" />
          </Box>
        )}
      </ParentCard>
    </PageContainer>
  );
};

export default LiburNasionalEdit;
