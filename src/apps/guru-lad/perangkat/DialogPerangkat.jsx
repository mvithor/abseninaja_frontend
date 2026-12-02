import PropTypes from 'prop-types';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Stack, Typography,
} from '@mui/material';
import IsiPratinjau from './IsiPratinjau';

const LABEL_ULANG = { sama: 'Coba lagi', bawaan: 'Muat ulang pratinjau' };

/** Dialog pratinjau perangkat ajar satu kelas. Seluruh keadaannya milik pemanggil. */
export default function DialogPerangkat({
  buka, kelas, keadaan, onTutup, onPilihBerkas, onCobaLagi, onIsiManual,
}) {
  const {
    memuat, data, galatBaca, jeda,
  } = keadaan;
  return (
    <Dialog
      open={buka}
      onClose={onTutup}
      maxWidth="md"
      fullWidth
      aria-labelledby="judul-perangkat"
      PaperProps={{ sx: { m: { xs: 1.5, sm: 4 }, width: { xs: 'calc(100% - 24px)', sm: '100%' } } }}
    >
      <DialogTitle id="judul-perangkat" sx={{ overflowWrap: 'anywhere' }}>{`Gunakan perangkat ajar untuk ${kelas.nama_kelas} · ${kelas.mapel}`}</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2}>
          {memuat && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }} role="status">
              <CircularProgress size={20} />
              <Typography sx={{ fontSize: 14 }}>Membaca perangkat ajar.</Typography>
            </Box>
          )}
          {!memuat && galatBaca && (
            <Alert
              severity={galatBaca.severity}
              action={galatBaca.ulang
                ? (
                  <Button color="inherit" disabled={Boolean(jeda)} onClick={onCobaLagi} sx={{ whiteSpace: 'nowrap' }}>
                    {LABEL_ULANG[galatBaca.ulang]}
                  </Button>
                )
                : undefined}
            >
              {jeda ? `${galatBaca.teks} Coba lagi dapat dipilih dalam ${jeda.detik} detik.` : galatBaca.teks}
            </Alert>
          )}
          {!memuat && data && (
            <IsiPratinjau data={data} onPilihBerkas={onPilihBerkas} onIsiManual={onIsiManual} />
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1, px: { xs: 2, sm: 3 } }}>
        <Button onClick={onTutup}>Tutup</Button>
      </DialogActions>
    </Dialog>
  );
}

DialogPerangkat.propTypes = {
  buka: PropTypes.bool.isRequired,
  kelas: PropTypes.object.isRequired,
  keadaan: PropTypes.object.isRequired,
  onTutup: PropTypes.func.isRequired,
  onPilihBerkas: PropTypes.func.isRequired,
  onCobaLagi: PropTypes.func.isRequired,
  onIsiManual: PropTypes.func.isRequired,
};
