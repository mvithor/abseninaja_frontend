import { useEffect, useId, useRef } from 'react';
import PropTypes from 'prop-types';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';

/**
 * Dialog konfirmasi menetap untuk 409 `SEMESTER_TANPA_OFFERING`.
 * Tetap terbuka sampai ditutup pengguna atau pengiriman ulang selesai; mengunci klik ganda secara sinkron.
 */
export default function DialogKonfirmasiTanpaOffering({
  open,
  pesan = '',
  memproses = false,
  onBatal,
  onKonfirmasi,
}) {
  const idDasar = useId();
  const idJudul = `${idDasar}-judul`;
  const idDeskripsi = `${idDasar}-deskripsi`;
  const kunciKirimRef = useRef(false);

  useEffect(() => {
    if (!memproses || !open) {
      kunciKirimRef.current = false;
    }
  }, [memproses, open]);

  const handleClose = () => {
    if (memproses || kunciKirimRef.current) return;
    onBatal?.();
  };

  const handleKonfirmasi = () => {
    if (memproses || kunciKirimRef.current) return;
    kunciKirimRef.current = true;
    onKonfirmasi?.();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      disableEscapeKeyDown={memproses}
      maxWidth="sm"
      fullWidth
      aria-labelledby={idJudul}
      aria-describedby={idDeskripsi}
    >
      <DialogTitle id={idJudul} sx={{ fontWeight: 600 }}>
        Aktifkan semester tanpa mata pelajaran?
      </DialogTitle>
      <DialogContent>
        <Alert id={idDeskripsi} severity="warning" sx={{ mt: 0.5 }}>
          {pesan}
        </Alert>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
        <Button
          type="button"
          variant="outlined"
          color="secondary"
          onClick={handleClose}
          disabled={memproses}
        >
          Batal
        </Button>
        <Button
          type="button"
          variant="contained"
          color="warning"
          onClick={handleKonfirmasi}
          disabled={memproses}
          startIcon={memproses ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {memproses ? 'Memproses...' : 'Tetap Aktifkan'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DialogKonfirmasiTanpaOffering.propTypes = {
  open: PropTypes.bool.isRequired,
  pesan: PropTypes.string,
  memproses: PropTypes.bool,
  onBatal: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
};
