import PropTypes from 'prop-types';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { IconRefresh } from '@tabler/icons-react';
import { PESAN_TUNGGU_POTRET } from './potretFormEdit';

/**
 * Tampilan selama potret data form edit belum tersedia (lihat `usePotretFormEdit`):
 * memuat, menunggu simpanan sebelumnya, luring, atau galat dengan tombol coba lagi.
 * Pesan galat memakai teks Indonesia tetap; pesan server hanya dipakai bila pengambil data
 * menandainya lewat `pesanPengguna`.
 */
export default function TungguPotretFormEdit({ status, galat = null, onCobaLagi }) {
  if (status === 'galat') {
    const pesan =
      typeof galat?.pesanPengguna === 'string' && galat.pesanPengguna.trim()
        ? galat.pesanPengguna
        : PESAN_TUNGGU_POTRET.galat;
    return (
      <Alert
        severity="error"
        sx={{ mb: 2 }}
        action={
          <Button
            color="inherit"
            size="small"
            startIcon={<IconRefresh size={15} />}
            onClick={onCobaLagi}
          >
            Coba Lagi
          </Button>
        }
      >
        {pesan}
      </Alert>
    );
  }

  if (status === 'luring' || status === 'simpananBerjalan') {
    return (
      <Alert severity="info" sx={{ mb: 2 }} icon={<CircularProgress size={18} />}>
        {PESAN_TUNGGU_POTRET[status]}
      </Alert>
    );
  }

  return (
    <Box display="flex" justifyContent="center" alignItems="center" height="40px">
      <CircularProgress aria-label="Memuat data" />
    </Box>
  );
}

TungguPotretFormEdit.propTypes = {
  status: PropTypes.oneOf(['memuat', 'simpananBerjalan', 'luring', 'galat', 'siap']).isRequired,
  galat: PropTypes.object,
  onCobaLagi: PropTypes.func.isRequired,
};
