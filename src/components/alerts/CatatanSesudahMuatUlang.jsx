import PropTypes from 'prop-types';
import { Alert, Box, Typography } from '@mui/material';

export const JUDUL_CATATAN_SESUDAH_MUAT_ULANG = (
  'Data sudah dimuat ulang. Periksa keterangan berikut sebelum menyimpan lagi.'
);

/**
 * Keterangan yang tetap tampil sesudah muat ulang membuka kunci hasil belum pasti (`catatan` dari
 * `useKunciHasilTidakPasti`): hilang hanya bila ditutup atau ada kiriman baru.
 */
export default function CatatanSesudahMuatUlang({ catatan, onTutup, children, sx }) {
  if (!catatan) return null;
  return (
    <Alert severity="info" onClose={onTutup} sx={{ textAlign: 'left', ...sx }}>
      <Typography variant="body2" fontWeight={600}>{JUDUL_CATATAN_SESUDAH_MUAT_ULANG}</Typography>
      <Box sx={{ mt: 1 }}>{children}</Box>
    </Alert>
  );
}

CatatanSesudahMuatUlang.propTypes = {
  catatan: PropTypes.object,
  onTutup: PropTypes.func.isRequired,
  children: PropTypes.node,
  sx: PropTypes.object,
};
