import PropTypes from 'prop-types';
import { Link as RouterLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Alert, Link } from '@mui/material';
import axiosInstance from 'src/utils/axiosInstance';
import { PESAN_JAM_BELUM_DIATUR, RUTE_PENGATURAN_JAM, opsiJamSekolah } from 'src/utils/jamSekolah';

/**
 * Peringatan bila jam sekolah belum diatur. Kuerinya ada di dalam komponen ini supaya jawabannya tidak merender
 * ulang halaman pemanggil (kamera pada layar pindai). Galat apa pun berarti tidak tampil.
 */
export default function PeringatanJamSekolah({ sx }) {
  const { data: belumDiatur, isError } = useQuery(opsiJamSekolah(axiosInstance));
  if (isError || belumDiatur !== true) return null;

  return (
    <Alert severity="warning" sx={sx}>
      {PESAN_JAM_BELUM_DIATUR}{' '}
      <Link component={RouterLink} to={RUTE_PENGATURAN_JAM} color="inherit" fontWeight={700}>
        Atur jam sekolah
      </Link>
    </Alert>
  );
}

PeringatanJamSekolah.propTypes = {
  sx: PropTypes.object,
};
