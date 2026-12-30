import PropTypes from 'prop-types';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';

/**
 * Pilihan yang wajib dijawab petugas sebelum uang bergerak lagi. Menutup dialog sama dengan pilihan aman (`onAman`):
 * tidak ada yang dikirim dan isian di belakangnya tidak berubah.
 */
const DialogPilihanUang = ({ buka, judul, pesan = '', labelAman, onAman, labelLain, onLain, tambahan = [] }) => (
  <Dialog open={buka} onClose={onAman} maxWidth="sm" fullWidth aria-labelledby="judul-pilihan-uang">
    <DialogTitle id="judul-pilihan-uang">{judul}</DialogTitle>
    <DialogContent dividers>
      <Alert severity="warning">{pesan}</Alert>
    </DialogContent>
    <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
      {tambahan.map(({ label, onPilih }) => <Button key={label} variant="outlined" onClick={onPilih}>{label}</Button>)}
      <Button variant="outlined" onClick={onLain}>{labelLain}</Button>
      <Button variant="contained" onClick={onAman} autoFocus>{labelAman}</Button>
    </DialogActions>
  </Dialog>
);

DialogPilihanUang.propTypes = {
  buka: PropTypes.bool.isRequired,
  judul: PropTypes.string.isRequired,
  pesan: PropTypes.string,
  labelAman: PropTypes.string.isRequired,
  onAman: PropTypes.func.isRequired,
  labelLain: PropTypes.string.isRequired,
  onLain: PropTypes.func.isRequired,
  tambahan: PropTypes.arrayOf(PropTypes.shape({ label: PropTypes.string, onPilih: PropTypes.func })),
};

export default DialogPilihanUang;
