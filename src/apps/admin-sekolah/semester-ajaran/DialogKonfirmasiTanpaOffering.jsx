import { useEffect, useId, useRef, useState } from 'react';
import { tombolDialogMemproses } from './aktivasiSemester';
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
 * `aksiSalin` (opsional): arahan ke alat "Salin dari semester lain" (`label`, `keterangan`, `onClick`).
 */
export default function DialogKonfirmasiTanpaOffering({
  open,
  pesan = '',
  memproses = false,
  onBatal,
  onKonfirmasi,
  aksiSalin = null,
}) {
  const idDasar = useId();
  const idJudul = `${idDasar}-judul`;
  const idDeskripsi = `${idDasar}-deskripsi`;
  const kunciKirimRef = useRef(false);
  // tombol yang diklik terakhir: hanya tombol itu yang menampilkan "Memproses..."
  const [aksiDiklik, setAksiDiklik] = useState(null);
  const diproses = tombolDialogMemproses({ memproses, aksiDiklik });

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
    setAksiDiklik('konfirmasi');
    onKonfirmasi?.();
  };

  const handleSalin = () => {
    if (memproses || kunciKirimRef.current) return;
    kunciKirimRef.current = true;
    setAksiDiklik('salin');
    aksiSalin?.onClick?.();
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
        {aksiSalin && (
          <Alert severity="info" sx={{ mt: 1.5 }}>
            {aksiSalin.keterangan}
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, flexWrap: 'wrap' }}>
        <Button
          type="button"
          variant="outlined"
          color="secondary"
          onClick={handleClose}
          disabled={memproses}
        >
          Batal
        </Button>
        {aksiSalin && (
          <Button
            type="button"
            variant="contained"
            color="primary"
            onClick={handleSalin}
            disabled={memproses}
            startIcon={diproses === 'salin' ? <CircularProgress size={16} color="inherit" /> : undefined}
          >
            {diproses === 'salin' ? 'Memproses...' : aksiSalin.label}
          </Button>
        )}
        <Button
          type="button"
          variant="contained"
          color="warning"
          onClick={handleKonfirmasi}
          disabled={memproses}
          startIcon={diproses === 'konfirmasi' ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          {diproses === 'konfirmasi' ? 'Memproses...' : 'Tetap Aktifkan'}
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
  aksiSalin: PropTypes.shape({
    label: PropTypes.string.isRequired,
    keterangan: PropTypes.string,
    onClick: PropTypes.func.isRequired,
  }),
};
