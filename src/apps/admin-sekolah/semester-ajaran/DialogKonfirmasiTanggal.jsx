import { useId, useRef } from 'react';
import PropTypes from 'prop-types';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';

/** Konfirmasi lama semester sebelum disimpan (W9-1). Terbuka selama `ringkasan` terisi. */
export default function DialogKonfirmasiTanggal({ ringkasan = null, onBatal, onKonfirmasi }) {
  const idDasar = useId();
  const idJudul = `${idDasar}-judul`;
  const idDeskripsi = `${idDasar}-deskripsi`;
  // isi terakhir dipertahankan selama animasi tutup
  const terakhirRef = useRef(null);
  if (ringkasan) terakhirRef.current = ringkasan;
  const isi = terakhirRef.current;

  return (
    <Dialog
      open={Boolean(ringkasan)}
      onClose={onBatal}
      maxWidth="sm"
      fullWidth
      aria-labelledby={idJudul}
      aria-describedby={idDeskripsi}
    >
      <DialogTitle id={idJudul} sx={{ fontWeight: 600 }}>
        {isi?.janggal ? 'Periksa lagi tanggal semester' : 'Konfirmasi tanggal semester'}
      </DialogTitle>
      <DialogContent>
        {isi?.janggal && (
          <Alert severity="error" variant="filled" sx={{ mb: 2, fontWeight: 600 }}>
            {isi.peringatan}
          </Alert>
        )}
        <Typography id={idDeskripsi}>{isi?.pesan}</Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, gap: 1, flexWrap: 'wrap' }}>
        <Button type="button" variant="outlined" color="secondary" onClick={onBatal}>
          Batal
        </Button>
        <Button type="button" variant="contained" color={isi?.janggal ? 'error' : 'primary'} onClick={onKonfirmasi}>
          {isi?.janggal ? 'Tetap Simpan' : 'Ya, Simpan'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

DialogKonfirmasiTanggal.propTypes = {
  ringkasan: PropTypes.shape({
    pesan: PropTypes.string.isRequired,
    janggal: PropTypes.bool.isRequired,
    peringatan: PropTypes.string,
  }),
  onBatal: PropTypes.func.isRequired,
  onKonfirmasi: PropTypes.func.isRequired,
};
