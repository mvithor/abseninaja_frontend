// Dialog "Cara membaca angka".
import PropTypes from 'prop-types';
import KerangkaDialog from '../../../components/ui/Dialog.jsx';
import { CARA_MEMBACA } from './aturanCakupanTp.js';

const DialogCaraMembaca = ({ buka, onTutup }) => (
  <KerangkaDialog
    buka={buka}
    onTutup={onTutup}
    judul="Cara membaca angka"
    sub="Berlaku untuk semua angka di halaman ini"
    garis
    lebar={560}
    kelas="cp-d"
    kaki={<button type="button" className="dabt lunak ui-tutup" onClick={onTutup}>Tutup</button>}
  >
    <dl className="cp-cm">
      {CARA_MEMBACA.map(([istilah, arti]) => (
        <div key={istilah}>
          <dt>{istilah}</dt>
          <dd>{arti}</dd>
        </div>
      ))}
    </dl>
  </KerangkaDialog>
);
DialogCaraMembaca.propTypes = { buka: PropTypes.bool.isRequired, onTutup: PropTypes.func.isRequired };

export default DialogCaraMembaca;
