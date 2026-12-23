// Lencana status tindak lanjut (rancangan `phTag`): dipakai baris daftar dan panel rincian murid.
import PropTypes from 'prop-types';
import { tanggalTampil } from '../aturanKepalaSekolah';
import '../desain/ph.css';

/** Warna lencana rancangan menurut warna status dari aturan. */
const NADA = Object.freeze({ warning: 'w', info: 'n', success: 'g' });

const StatusTindakLanjut = ({ label, warna, tanggal = null, awalan = true }) => (
  <span className="ph-tgw">
    <span className={`ph-tg ${NADA[warna] ?? 'n'}`}>{awalan && <span className="pre">Tindak lanjut:</span>}{label}</span>
    {tanggal && <small>{tanggalTampil(tanggal)}</small>}
  </span>
);

StatusTindakLanjut.propTypes = {
  label: PropTypes.string.isRequired, warna: PropTypes.string, tanggal: PropTypes.string, awalan: PropTypes.bool,
};

export default StatusTindakLanjut;
