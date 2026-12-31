import PropTypes from 'prop-types';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { LABEL_PLATFORM, NAMA_TOKO, SYARAT_TOKO } from './aturanVersiAplikasi';
import { SX_PERINGATAN } from './gayaPeringatan';

/** Konfirmasi wajib sebelum kode build minimum dinaikkan. Dipasang hanya selama ada kenaikan yang menunggu. */
const DialogNaikkanMinimum = ({
  platform, minimumLama, minimumBaru, versiTersimpan, kodeBuildTersimpan, onBatal, onKonfirmasi,
}) => {
  const label = LABEL_PLATFORM[platform];
  const toko = NAMA_TOKO[platform];

  return (
    <Dialog open onClose={onBatal} fullWidth maxWidth="sm" aria-labelledby={`judul-naik-${platform}`}>
      <DialogTitle id={`judul-naik-${platform}`}>{`Naikkan Kode Build Minimum ${label}?`}</DialogTitle>
      <DialogContent>
        <Typography variant="body1">{`Platform: ${label}`}</Typography>
        <Typography variant="body1">{`Minimum lama: ${minimumLama}`}</Typography>
        <Typography variant="body1" fontWeight={700}>{`Minimum baru: ${minimumBaru}`}</Typography>
        <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
          {`Versi terbaru tersimpan: ${versiTersimpan} (kode build ${kodeBuildTersimpan}). `
            + 'Perubahan lain pada formulir ini ikut disimpan.'}
        </Typography>
        <Alert severity="warning" sx={{ mt: 2, ...SX_PERINGATAN }}>
          {`Aplikasi ${label} dengan kode build di bawah ${minimumBaru} wajib diperbarui sebelum dapat dipakai lagi.`}
        </Alert>
        <Typography variant="body2" sx={{ mt: 2 }}>
          {`Lanjutkan hanya bila versi dengan kode build ${minimumBaru} atau lebih baru sudah tersedia di ${toko} `
            + `untuk semua pengguna (${SYARAT_TOKO[platform]}). Bila belum, pengguna yang belum menerima versi itu `
            + 'tidak dapat memakai aplikasi.'}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {/* Fokus awal pada Batal agar tombol Enter tidak langsung menaikkan minimum. */}
        <Button type="button" onClick={onBatal} autoFocus>Batal</Button>
        <Button type="button" variant="contained" color="error" onClick={onKonfirmasi}>
          {`Ya, Naikkan ke ${minimumBaru}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

DialogNaikkanMinimum.propTypes = {
  platform: PropTypes.oneOf(['android', 'ios']).isRequired,
  minimumLama: PropTypes.number.isRequired,
  minimumBaru: PropTypes.number.isRequired,
  versiTersimpan: PropTypes.string.isRequired,
  kodeBuildTersimpan: PropTypes.number.isRequired,
  onBatal: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
};

export default DialogNaikkanMinimum;
