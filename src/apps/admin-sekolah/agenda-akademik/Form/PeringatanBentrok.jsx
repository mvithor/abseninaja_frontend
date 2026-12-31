// Peringatan di formulir bila tanggal yang dipilih sudah berisi agenda lain untuk tingkat atau kelas yang sama.
// Server tidak memeriksanya, jadi dihitung di sini dari daftar agenda rentang itu. Tidak pernah memblokir simpan.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Typography } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { ambilAgenda, kunciAgendaAdmin, ulangiMuat } from 'src/apps/agenda-akademik/apiAgendaAkademik';
import {
  HARI_AGENDA_MAKS, adalahYMD, formatRentang, judulAgendaTampil, selisihHari,
} from 'src/apps/agenda-akademik/aturanAgenda';
import { cariBentrok, labelCakupan } from 'src/apps/agenda-akademik/aturanCakupan';

const TAMPIL_MAKS = 3;

const PeringatanBentrok = ({ mulai, selesai, cakupan, idSendiri = null, sasaran }) => {
  const userId = useSelector((state) => state.user.userId);
  const sah = adalahYMD(mulai) && adalahYMD(selesai) && mulai <= selesai && selisihHari(mulai, selesai) < HARI_AGENDA_MAKS;
  // Kunci berawalan sama dengan daftar agenda, jadi ikut disegarkan sesudah simpan.
  const daftar = useQuery({
    queryKey: kunciAgendaAdmin(userId, 'bentrok', mulai, selesai),
    queryFn: () => ambilAgenda(axiosInstance, { dari: mulai, sampai: selesai }),
    enabled: sah,
    retry: ulangiMuat,
  });

  if (!sah) return null;
  if (daftar.isError) {
    return (
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 1 }}>
        Bentrok dengan agenda lain belum dapat diperiksa.
      </Typography>
    );
  }
  const bentrok = cariBentrok(daftar.data, { mulai, selesai, cakupan, idSendiri }, sasaran);
  if (bentrok.length === 0) return null;
  const sisa = bentrok.length - TAMPIL_MAKS;

  return (
    <Alert severity="warning" sx={{ mt: 2 }}>
      Tanggal ini sudah ada agenda lain untuk tingkat atau kelas yang sama. Anda tetap bisa menyimpan.
      <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
        {bentrok.slice(0, TAMPIL_MAKS).map((a) => (
          <li key={a.id}>
            {`${judulAgendaTampil(a.judul)} (${labelCakupan(a, sasaran).pendek}), ${formatRentang(a.tanggal_mulai, a.tanggal_selesai)}`}
          </li>
        ))}
        {sisa > 0 ? <li>{`dan ${sisa} agenda lain`}</li> : null}
      </Box>
    </Alert>
  );
};

PeringatanBentrok.propTypes = {
  mulai: PropTypes.string,
  selesai: PropTypes.string,
  cakupan: PropTypes.shape({ semua: PropTypes.bool, tingkat: PropTypes.array, kelas: PropTypes.array }).isRequired,
  idSendiri: PropTypes.string,
  sasaran: PropTypes.shape({ tingkat: PropTypes.array.isRequired }).isRequired,
};

export default PeringatanBentrok;
