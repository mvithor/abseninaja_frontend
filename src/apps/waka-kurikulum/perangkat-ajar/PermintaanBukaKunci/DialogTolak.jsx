import { useState } from 'react';
import PropTypes from 'prop-types';
import { Alert, Typography } from '@mui/material';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import CustomFormLabel from 'src/components/forms/theme-elements/CustomFormLabel';
import CustomOutlinedInput from 'src/components/forms/theme-elements/CustomOutlinedInput';
import { badanTolak, CATATAN_MAKS, urlTolak } from './antreanBukaKunci.js';
import { useKeputusan } from './useKeputusan';

const DialogTolak = ({ target, onClose, onSelesai, onDitutup }) => {
  const { guru, mapel, kelas, jenis } = target;
  const [catatan, setCatatan] = useState('');
  const { kirim, galat, sibuk } = useKeputusan({
    url: urlTolak(target.id),
    pesanSukses: 'Permintaan ditolak',
    onSelesai,
    onDitutup,
  });

  return (
    <DialogKonfirmasi
      buka
      judul="Tolak permintaan buka kunci?"
      isi={[jenis?.label, guru?.nama, mapel?.nama, kelas?.nama].filter(Boolean).join(' · ')}
      tombol="Tolak"
      sibuk={sibuk}
      onKonfirmasi={() => kirim(badanTolak(catatan))}
      onTutup={onClose}
    >
      <CustomFormLabel htmlFor="catatan">Catatan (opsional)</CustomFormLabel>
      <CustomOutlinedInput
        id="catatan"
        value={catatan}
        onChange={(e) => setCatatan(e.target.value)}
        multiline
        minRows={3}
        fullWidth
        inputProps={{ maxLength: CATATAN_MAKS }}
      />
      <Typography variant="caption" color="text.secondary">
        Catatan terlihat oleh guru, paling banyak {CATATAN_MAKS} karakter.
      </Typography>
      {galat && <Alert severity="error" sx={{ mt: 2 }}>{galat}</Alert>}
    </DialogKonfirmasi>
  );
};

DialogTolak.propTypes = {
  target: PropTypes.shape({
    id: PropTypes.string.isRequired,
    guru: PropTypes.object,
    mapel: PropTypes.object,
    kelas: PropTypes.object,
    jenis: PropTypes.object,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
  onSelesai: PropTypes.func.isRequired,
  onDitutup: PropTypes.func.isRequired,
};

export default DialogTolak;
