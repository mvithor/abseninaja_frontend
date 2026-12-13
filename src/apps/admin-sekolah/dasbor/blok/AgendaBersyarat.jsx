// Blok 2 (hal 7): hanya tampil bila ada agenda yang mengubah absensi dalam tiga hari ke depan.
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Box, Typography } from '@mui/material';
import { IconArrowRight, IconCalendarEvent } from '@tabler/icons-react';
import axiosInstance from 'src/utils/axiosInstance';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { ambilAgenda, ambilSasaran, kunciAgendaAdmin, kunciSasaranAgenda, ulangiMuat } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import { URL_AGENDA } from 'src/apps/agenda-akademik/rute';
import { cakupanAgenda } from 'src/apps/agenda-akademik/aturanCakupan';
import { tanggalDiZona } from '../aturan/waktu.js';
import { agendaMendatang, jendelaAgenda, teksAgenda } from '../sumber/agenda.js';
import { PONSEL, useSekarang } from '../umum/layar.js';

const AgendaBersyarat = () => {
  const zona = useSchoolTimezone();
  const hariIni = tanggalDiZona(zona, useSekarang());
  const userId = useSelector((state) => state.user?.userId);
  const { data } = useQuery({
    // Awalan yang sama dengan halaman agenda, jadi suntingan kalender menyegarkan baris ini juga.
    queryKey: kunciAgendaAdmin(userId, 'dasbor', hariIni),
    queryFn: () => ambilAgenda(axiosInstance, jendelaAgenda(hariIni)),
    staleTime: 300_000,
    retry: ulangiMuat,
  });
  const daftar = agendaMendatang(data, hariIni);
  const agenda = daftar[0];
  // Nama tingkat dan kelas hanya diambil bila agendanya tidak berlaku untuk seluruh sekolah.
  const { data: sasaran } = useQuery({
    queryKey: kunciSasaranAgenda(userId),
    queryFn: () => ambilSasaran(axiosInstance),
    enabled: Boolean(agenda) && !cakupanAgenda(agenda).semua,
    staleTime: 300_000,
    retry: ulangiMuat,
  });
  // Tanpa agenda (atau gagal dimuat) elemennya tidak ada.
  if (!agenda) return null;
  const { tanggal, isi } = teksAgenda(agenda, sasaran);

  return (
    <Box
      component="aside"
      aria-label="Agenda yang mengubah absensi"
      sx={(t) => ({
        display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 56, borderRadius: '12px', bgcolor: t.admin.warna.kabut,
        p: '6px 8px 6px 20px', fontSize: '0.9375rem',
        [PONSEL]: { flexWrap: 'wrap', alignItems: 'flex-start', p: '12px 16px', gap: 1 },
      })}
    >
      <Box aria-hidden sx={(t) => ({ color: t.admin.warna.fokus, display: 'flex' })}>
        <IconCalendarEvent size={20} stroke={1.6} />
      </Box>
      <Typography variant="subtitle1" sx={{ flex: 1, minWidth: 0 }}>
        <Box component="strong" sx={{ fontWeight: 600 }}>{tanggal}</Box> {isi}
      </Typography>
      <Box
        component={Link}
        to={URL_AGENDA}
        sx={(t) => ({
          display: 'inline-flex', alignItems: 'center', gap: 0.75, minHeight: 44, px: 1.5, color: t.admin.warna.tautan,
          fontSize: '0.8125rem', fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap',
          [PONSEL]: { flexBasis: '100%', pl: '28px' },
        })}
      >
        Lihat agenda <IconArrowRight size={16} aria-hidden />
      </Box>
    </Box>
  );
};

export default AgendaBersyarat;
