import PropTypes from 'prop-types';
import Alert from '@mui/material/Alert';

/**
 * Panel peringatan menetap setelah penghapusan akun berhasil tetapi ada efek lanjutan
 * (mis. pencabutan sesi, cache, atau pembaruan akses wali) yang belum seluruhnya selesai.
 * Tidak pernah hilang sendiri; hanya dapat ditutup manual bila `onTutup` diberikan.
 */
export default function PanelPeringatanHapus({ peringatan, onTutup, sx }) {
  if (typeof peringatan !== 'string' || peringatan.trim() === '') return null;

  return (
    <Alert
      severity="warning"
      onClose={typeof onTutup === 'function' ? onTutup : undefined}
      sx={sx}
    >
      {peringatan}
    </Alert>
  );
}

PanelPeringatanHapus.propTypes = {
  peringatan: PropTypes.string,
  onTutup: PropTypes.func,
  sx: PropTypes.object,
};
