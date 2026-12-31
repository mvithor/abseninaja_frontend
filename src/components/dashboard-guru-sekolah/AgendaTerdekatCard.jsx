// Bentuknya meniru DeadlineMendatangCard. Berdiri sendiri: tidak bergantung semester atau penugasan,
// sehingga tetap tampil saat libur.
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import { IconCalendarDue } from '@tabler/icons-react';
import DashboardCard from 'src/components/shared/DashboardCard';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import { ambilAgendaGuru, kunciAgendaGuru, ulangiMuat } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  LABEL_SIFAT, WARNA_SIFAT, agendaTerdekat, formatRentang, geserHari, hariIniDiZona, jarakWaktu, judulAgendaTampil,
} from 'src/apps/agenda-akademik/aturanAgenda';
import { warnaKotakHari } from 'src/apps/admin-sekolah/agenda-akademik/Kalender/gayaTahun';

const HARI_KE_DEPAN = 90;

const AgendaTerdekatCard = () => {
  const userId = useSelector((state) => state.user.userId);
  const hariIni = hariIniDiZona(useSchoolTimezone());
  const { data, isError, error, refetch } = useQuery({
    queryKey: kunciAgendaGuru(userId, hariIni),
    queryFn: () => ambilAgendaGuru(axiosInstance, { dari: hariIni, sampai: geserHari(hariIni, HARI_KE_DEPAN) }),
    retry: ulangiMuat,
  });
  const items = agendaTerdekat(data ?? [], hariIni);

  return (
    <DashboardCard title="Agenda Terdekat">
      {!data && isError ? (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => refetch()}>Coba lagi</Button>}>
          {error.message}
        </Alert>
      ) : !data ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
          <CircularProgress aria-label="Memuat agenda" />
        </Box>
      ) : items.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 3, color: 'text.secondary' }}>
          <IconCalendarDue size={40} aria-hidden="true" />
          <Typography variant="subtitle1" color="text.primary" sx={{ mt: 1 }}>
            {`Tidak ada agenda dalam ${HARI_KE_DEPAN} hari ke depan`}
          </Typography>
        </Box>
      ) : (
        <Stack divider={<Divider flexItem />} spacing={1.5}>
          {items.map((item) => (
            <Box
              key={`${item.sumber}-${item.id}`}
              sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, minWidth: 0 }}
            >
              <Box sx={{ minWidth: 0, flex: '1 1 160px' }}>
                <Typography variant="subtitle1" fontWeight={600} sx={{ overflowWrap: 'anywhere' }}>{judulAgendaTampil(item.judul)}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {`${formatRentang(item.tanggal_mulai, item.tanggal_selesai)}, ${jarakWaktu(item, hariIni).toLowerCase()}`}
                </Typography>
              </Box>
              {/* Latar tipis tanpa garis tepi (keputusan pemilik), warna teks dan latar sama dengan kotak hari kalender. */}
              <Chip
                size="small"
                label={LABEL_SIFAT[item.sifat_hari] ?? 'Libur'}
                sx={(theme) => ({
                  maxWidth: '100%',
                  ...warnaKotakHari(theme.palette, { warna: WARNA_SIFAT[item.sifat_hari] ?? 'error' }),
                })}
              />
            </Box>
          ))}
        </Stack>
      )}
    </DashboardCard>
  );
};

export default AgendaTerdekatCard;
