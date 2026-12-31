// Label status rancangan (.wtg). `status` = status server (atau 'lewat'); `nada` + `teks` untuk label lain (mis. "Versi 2").
import PropTypes from 'prop-types';
import { rupaStatus } from './statusDokumen.js';

const LabelStatus = ({ status, nada, teks }) => {
  const rupa = status ? rupaStatus(status) : { kelas: nada ?? 'b', teks: '' };
  return <span className={`wtg ${nada ?? rupa.kelas}`}>{teks ?? rupa.teks}</span>;
};

LabelStatus.propTypes = {
  status: PropTypes.string, nada: PropTypes.oneOf(['d', 'm', 'r', 'b', 'l']), teks: PropTypes.string,
};

export default LabelStatus;
