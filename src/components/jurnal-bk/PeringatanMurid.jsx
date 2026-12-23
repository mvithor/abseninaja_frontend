import PropTypes from 'prop-types';
import { Alert, Button } from '@mui/material';

/** Keadaan murid tujuan yang tidak (atau belum) boleh diisikan; kosong bila tidak ada masalah. */
const PeringatanMurid = ({ ditolak, gagal, tertahan, cobaLagi }) => {
  if (ditolak) {
    return <Alert severity="error" sx={{ mb: 2 }}>Murid dari layar sebelumnya tidak lagi dapat dibuka.</Alert>;
  }
  if (!gagal) return null;
  return (
    <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={cobaLagi}>Coba lagi</Button>}>
      {tertahan
        ? 'Akses murid belum dapat diperiksa ulang. Murid disembunyikan dan belum bisa disimpan; isian lain tetap ada.'
        : 'Murid dari layar sebelumnya belum dapat diperiksa, jadi belum diisikan. Periksa koneksi lalu coba lagi.'}
    </Alert>
  );
};

PeringatanMurid.propTypes = {
  ditolak: PropTypes.bool,
  gagal: PropTypes.bool,
  tertahan: PropTypes.bool,
  cobaLagi: PropTypes.func,
};

export default PeringatanMurid;
