import PropTypes from 'prop-types';
import { Alert, Typography } from '@mui/material';
import { PESAN_BELUM_ADA_DATA, PESAN_SEMESTER_BELUM_DIATUR, susunKehadiranHariIni } from '../aturanKepalaSekolah';
import DaftarAngkaStatus from './DaftarAngkaStatus';

/** Isi kartu kehadiran murid hari ini: angka, "Hari libur" (bukan nol), atau ajakan mengatur semester. */
const IsiKehadiranHariIni = ({ murid, hari }) => {
  const kehadiran = susunKehadiranHariIni(murid, hari);
  if (kehadiran.keadaan === 'belum_diatur') return <Alert severity="info">{PESAN_SEMESTER_BELUM_DIATUR}</Alert>;
  if (kehadiran.keadaan === 'libur') {
    return (
      <>
        <Typography variant="h5" fontWeight={700}>Hari libur</Typography>
        <Typography variant="body2">{kehadiran.label}</Typography>
      </>
    );
  }
  if (kehadiran.keadaan === 'tanpa_data') {
    return (
      <>
        <Typography variant="h5" fontWeight={700}>{PESAN_BELUM_ADA_DATA}</Typography>
        <Typography variant="body2">{kehadiran.label}</Typography>
      </>
    );
  }
  return <DaftarAngkaStatus angka={kehadiran.angka} />;
};

IsiKehadiranHariIni.propTypes = { murid: PropTypes.object, hari: PropTypes.object };

export default IsiKehadiranHariIni;
