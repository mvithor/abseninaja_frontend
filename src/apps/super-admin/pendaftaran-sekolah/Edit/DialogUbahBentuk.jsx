import PropTypes from 'prop-types';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

/** Konfirmasi wajib sebelum bentuk pendidikan diganti. Dipasang hanya selama ada perubahan yang menunggu. */
const DialogUbahBentuk = ({ namaSekolah, bentukLama, bentukBaru, statusBaru, onBatal, onKonfirmasi }) => (
  <Dialog open onClose={onBatal} fullWidth maxWidth="sm" aria-labelledby="judul-ubah-bentuk">
    <DialogTitle id="judul-ubah-bentuk">Ubah Bentuk Pendidikan?</DialogTitle>
    <DialogContent sx={{ overflowWrap: 'anywhere' }}>
      <Typography variant="body1">{`Sekolah: ${namaSekolah}`}</Typography>
      <Typography variant="body1">{`Bentuk lama: ${bentukLama}`}</Typography>
      <Typography variant="body1" fontWeight={700}>{`Bentuk baru: ${bentukBaru}`}</Typography>
      {statusBaru ? (
        <Typography variant="body1">{`Status pendaftaran ikut diubah menjadi ${statusBaru}.`}</Typography>
      ) : null}
      <Typography variant="body2" color="textSecondary" sx={{ mt: 2 }}>
        Bentuk pendidikan menentukan fitur tambahan yang dapat dinyalakan untuk sekolah ini. Sesudah diisi, bentuk
        pendidikan tidak dapat dikosongkan lagi.
      </Typography>
    </DialogContent>
    <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
      {/* Fokus awal pada Batal agar tombol Enter tidak langsung menyimpan. */}
      <Button type="button" onClick={onBatal} autoFocus>Batal</Button>
      <Button type="button" variant="contained" onClick={onKonfirmasi}>Ya, Ubah Bentuk</Button>
    </DialogActions>
  </Dialog>
);

DialogUbahBentuk.propTypes = {
  namaSekolah: PropTypes.string.isRequired,
  bentukLama: PropTypes.string.isRequired,
  bentukBaru: PropTypes.string.isRequired,
  statusBaru: PropTypes.string,
  onBatal: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
};

export default DialogUbahBentuk;
