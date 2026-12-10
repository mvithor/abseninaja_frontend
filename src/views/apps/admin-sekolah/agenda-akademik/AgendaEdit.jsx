import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import PageContainer from 'src/components/container/PageContainer';
import ParentCard from 'src/components/shared/ParentCard';
import axiosInstance from 'src/utils/axiosInstance';
import AgendaForm from 'src/apps/admin-sekolah/agenda-akademik/Form/AgendaForm';
import { ambilSatuAgenda, kunciAgendaAdmin, ulangiMuat } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import { URL_AGENDA } from 'src/apps/agenda-akademik/rute';

const AgendaEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const userId = useSelector((state) => state.user.userId);
  const { data, isError, error, refetch } = useQuery({
    queryKey: kunciAgendaAdmin(userId, 'satu', id),
    queryFn: () => ambilSatuAgenda(axiosInstance, id),
    retry: ulangiMuat,
    // Formulir tidak boleh berangkat dari salinan lama: `diperbarui_pada` yang usang ditolak server.
    gcTime: 0,
  });

  return (
    <PageContainer title="Edit Agenda" description="Edit Agenda">
      <ParentCard title="Form Edit Agenda">
        {data ? (
          <AgendaForm key={`${userId}-${data.id}`} userId={userId} agenda={data} />
        ) : isError ? (
          <Alert
            severity="error"
            action={(
              <>
                <Button color="inherit" size="small" onClick={() => refetch()}>Coba lagi</Button>
                <Button color="inherit" size="small" onClick={() => navigate(URL_AGENDA)}>Ke daftar</Button>
              </>
            )}
          >
            {error.message}
          </Alert>
        ) : (
          <Box display="flex" justifyContent="center" alignItems="center" height="40px">
            <CircularProgress aria-label="Memuat agenda" />
          </Box>
        )}
      </ParentCard>
    </PageContainer>
  );
};

export default AgendaEdit;
