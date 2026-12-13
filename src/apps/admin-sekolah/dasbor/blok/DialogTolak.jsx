// Alasan tolak wajib dipilih; "Lainnya" wajib ditulis. Hasilnya dikirim sebagai `catatan_admin`.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Box, Button, CircularProgress, FormControl, FormControlLabel, FormLabel, Radio, RadioGroup, Typography } from '@mui/material';
import { IconAlertCircle } from '@tabler/icons-react';
import CustomTextField from 'src/components/forms/theme-elements/CustomTextField';
import { ALASAN_LAINNYA, ALASAN_TOLAK, CATATAN_MAKS, validasiTolak } from '../sumber/izin.js';
import DialogDasbor from '../umum/DialogDasbor.jsx';

export const Galat = ({ children, id }) => (
  <Box id={id} role="alert" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, color: 'error.main', mt: 1 }}>
    <IconAlertCircle size={16} aria-hidden />
    <Typography variant="body2" sx={{ color: 'error.main' }}>{children}</Typography>
  </Box>
);
Galat.propTypes = { children: PropTypes.node.isRequired, id: PropTypes.string };

/** `sibuk`: sedang dikirim. `jeda`: server meminta menunggu (429); Batal tetap bisa. */
const DialogTolak = ({ butir, sibuk, jeda, galatKirim, onBatal, onKirim }) => {
  const [alasan, setAlasan] = useState('');
  const [tulisan, setTulisan] = useState('');
  const [dicoba, setDicoba] = useState(false);
  const hasil = validasiTolak({ alasan, tulisan });
  const galat = dicoba ? hasil.galat : {};

  const kirim = () => {
    setDicoba(true);
    if (hasil.sah) onKirim(hasil.catatan);
  };

  return (
    <DialogDasbor
      open
      onClose={onBatal}
      sibuk={sibuk}
      judul="Tolak pengajuan izin"
      keterangan={`${butir.nama} · ${butir.jenisIzin} ${butir.tanggalIzin}`}
      batal={<Button variant="text" disabled={sibuk} onClick={onBatal}>Batal</Button>}
      utama={(
        <Button variant="contained" disabled={sibuk || jeda} onClick={kirim} startIcon={sibuk ? <CircularProgress size={16} color="inherit" /> : null}>
          Tolak izin
        </Button>
      )}
    >
      <FormControl component="fieldset" error={Boolean(galat.alasan)}>
        <FormLabel component="legend">Alasan penolakan</FormLabel>
        <RadioGroup name="alasan-tolak" value={alasan} onChange={(e) => setAlasan(e.target.value)}>
          {ALASAN_TOLAK.map((pilihan) => <FormControlLabel key={pilihan} value={pilihan} control={<Radio />} label={pilihan} />)}
        </RadioGroup>
      </FormControl>
      {galat.alasan && <Galat>{galat.alasan}</Galat>}
      {alasan === ALASAN_LAINNYA && (
        <Box sx={{ mt: 1.5 }}>
          <CustomTextField
            fullWidth
            multiline
            minRows={3}
            value={tulisan}
            onChange={(e) => setTulisan(e.target.value)}
            error={Boolean(galat.tulisan)}
            slotProps={{ htmlInput: { maxLength: CATATAN_MAKS, 'aria-label': 'Tulis alasan' } }}
            placeholder="Tulis alasannya"
            helperText={`${tulisan.length}/${CATATAN_MAKS}`}
          />
          {galat.tulisan && <Galat>{galat.tulisan}</Galat>}
        </Box>
      )}
      {galatKirim && <Galat>{galatKirim}</Galat>}
      {jeda && <Typography variant="body2" role="status" sx={{ mt: 1 }}>Tombol aktif lagi sebentar lagi.</Typography>}
    </DialogDasbor>
  );
};

DialogTolak.propTypes = {
  butir: PropTypes.object.isRequired,
  sibuk: PropTypes.bool.isRequired,
  jeda: PropTypes.bool,
  galatKirim: PropTypes.string,
  onBatal: PropTypes.func.isRequired,
  onKirim: PropTypes.func.isRequired,
};

export default DialogTolak;
