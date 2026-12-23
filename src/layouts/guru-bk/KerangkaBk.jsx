// Kerangka portal Guru BK (rancangan dasbor-guru-bk.html): KerangkaAdmin dengan menu, hitungan, logo, bilah atas, dan pencarian
// portal BK. Dipilih FullLayout lewat pilihKerangka untuk akun berportal Guru BK.
import PropTypes from 'prop-types';
import KerangkaAdmin from '../admin-sekolah/KerangkaAdmin.jsx';
import { PORTAL_KERANGKA_BK } from './portalKerangkaBk.js';

const KerangkaBk = ({ halaman }) => <KerangkaAdmin halaman={halaman} portal={PORTAL_KERANGKA_BK} />;

KerangkaBk.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaBk;
