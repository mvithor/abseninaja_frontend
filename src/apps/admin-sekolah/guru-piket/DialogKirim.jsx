// Cangkang dialog guru piket di atas DialogDasbor: galat di atas tombol, tombol utama dengan putaran dan hitung mundur
// jeda, dan tombol tutup yang dibekukan selagi mengirim.
import PropTypes from 'prop-types';
import { Button, CircularProgress } from '@mui/material';
import DialogDasbor from '../dasbor/umum/DialogDasbor.jsx';
import { Galat } from '../dasbor/umum/Isian.jsx';

const DialogKirim = ({
  judul, keterangan, tombol, teksBatal = 'Batal', kirim, tunggu = false, onKirim, onTutup, children,
}) => (
  <DialogDasbor
    open
    onClose={onTutup}
    sibuk={kirim.mengirim}
    judul={judul}
    keterangan={keterangan}
    galat={kirim.galat ? <Galat>{kirim.galat}</Galat> : null}
    batal={<Button variant="text" onClick={onTutup} disabled={kirim.mengirim}>{teksBatal}</Button>}
    utama={(
      <Button
        variant="contained"
        onClick={onKirim}
        disabled={kirim.mengirim || kirim.sisaDetik > 0 || tunggu}
        startIcon={kirim.mengirim ? <CircularProgress size={16} color="inherit" aria-hidden="true" /> : null}
      >
        {kirim.sisaDetik > 0 ? `${tombol} (${kirim.sisaDetik} detik)` : tombol}
      </Button>
    )}
  >
    {children}
  </DialogDasbor>
);

DialogKirim.propTypes = {
  judul: PropTypes.string.isRequired,
  keterangan: PropTypes.string,
  tombol: PropTypes.string.isRequired,
  teksBatal: PropTypes.string,
  kirim: PropTypes.shape({
    galat: PropTypes.string, mengirim: PropTypes.bool, sisaDetik: PropTypes.number,
  }).isRequired,
  /** Isian masih diperiksa ke server. */
  tunggu: PropTypes.bool,
  onKirim: PropTypes.func.isRequired,
  onTutup: PropTypes.func.isRequired,
  children: PropTypes.node,
};

export default DialogKirim;
