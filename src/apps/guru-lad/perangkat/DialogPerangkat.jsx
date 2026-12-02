import PropTypes from 'prop-types';
import {
  Dialog, DialogContent, DialogTitle,
} from '@mui/material';

/** Dialog pratinjau perangkat ajar satu kelas. */
export default function DialogPerangkat({ buka, kelas, onTutup }) {
  return (
    <Dialog open={buka} onClose={onTutup} maxWidth="md" fullWidth aria-labelledby="judul-perangkat">
      <DialogTitle id="judul-perangkat">{`Gunakan perangkat ajar untuk ${kelas.nama_kelas} · ${kelas.mapel}`}</DialogTitle>
      <DialogContent dividers />
    </Dialog>
  );
}

DialogPerangkat.propTypes = {
  buka: PropTypes.bool.isRequired,
  kelas: PropTypes.object.isRequired,
  onTutup: PropTypes.func.isRequired,
};
