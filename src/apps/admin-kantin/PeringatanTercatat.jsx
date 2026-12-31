import PropTypes from 'prop-types';
import { Alert } from '@mui/material';

/**
 * Jawaban "sudah tercatat" berarti saldo tidak berubah oleh kiriman ini. Petugas harus membacanya sebelum menerima uang
 * atau menyerahkan pesanan lagi, jadi peringatannya menetap sampai ditutup.
 */
const PeringatanTercatat = ({ pesan, onTutup }) => (pesan ? (
  <Alert severity="warning" closeText="Tutup" onClose={onTutup} sx={{ mb: 2 }}>
    {pesan}
  </Alert>
) : null);

PeringatanTercatat.propTypes = {
  pesan: PropTypes.string,
  onTutup: PropTypes.func.isRequired,
};

export default PeringatanTercatat;
