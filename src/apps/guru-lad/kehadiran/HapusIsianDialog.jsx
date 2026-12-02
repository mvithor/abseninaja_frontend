import PropTypes from 'prop-types';
import {
  Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
} from '@mui/material';
import { TEKS_KODE, tanggalPanjang } from './kehadiran';
import { sebutanIsian } from './hapusIsian';
import { KALIMAT_KEPUTUSAN } from '../sambungan/kehadiranSambung';

const besarAwal = (teks) => `${teks.charAt(0).toUpperCase()}${teks.slice(1)}`;

/**
 * Konfirmasi hapus satu isian guru pada kelas yang tersambung (28.7). `sasaran` dipertahankan selama dialog menutup
 * supaya isinya tidak hilang di tengah animasi. Batal difokuskan lebih dulu, jadi Enter tidak langsung menghapus.
 */
export default function HapusIsianDialog({
  buka, sasaran, sibuk, onHapus, onTutup, onSelesaiTutup,
}) {
  return (
    <Dialog
      open={buka}
      onClose={sibuk ? undefined : onTutup}
      maxWidth="xs"
      fullWidth
      aria-labelledby="judul-hapus-isian"
      slotProps={{ transition: { onExited: onSelesaiTutup } }}
    >
      <DialogTitle id="judul-hapus-isian">Hapus isian kehadiran?</DialogTitle>
      <DialogContent>
        {sasaran && (
          <DialogContentText sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
            {`${besarAwal(sebutanIsian(sasaran.asal) ?? 'isian')} ${sasaran.nama} pada P${sasaran.nomor}, `
              + `${tanggalPanjang(sasaran.tanggal)}: ${TEKS_KODE[sasaran.kode] ?? sasaran.kode}.`}
          </DialogContentText>
        )}
        <DialogContentText>{KALIMAT_KEPUTUSAN.akibatHapusIsian}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onTutup} disabled={sibuk} autoFocus>Batal</Button>
        <Button color="error" variant="contained" onClick={onHapus} disabled={sibuk}>
          {sibuk ? 'Menghapus...' : 'Hapus isian'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

HapusIsianDialog.propTypes = {
  buka: PropTypes.bool.isRequired,
  sasaran: PropTypes.shape({
    nama: PropTypes.string, nomor: PropTypes.number, tanggal: PropTypes.string, kode: PropTypes.string, asal: PropTypes.string,
  }),
  sibuk: PropTypes.bool.isRequired,
  onHapus: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  onSelesaiTutup: PropTypes.func.isRequired,
};
