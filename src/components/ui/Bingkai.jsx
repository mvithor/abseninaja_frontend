// Pembungkus komponen bersama: kelas `.ui` dan variabel warna rancangan. Halaman yang memakai komponen dari folder ini
// dibungkus sekali; dialog dan lembar bawah memasang kelasnya sendiri.
import PropTypes from 'prop-types';
import { VARIABEL } from '../../theme/admin/variabel.js';
import './ui.css';

const Bingkai = ({ kelas = '', children }) => (
  <div className={`ui ${kelas}`.trim()} style={VARIABEL}>{children}</div>
);

Bingkai.propTypes = { kelas: PropTypes.string, children: PropTypes.node.isRequired };

export default Bingkai;
