// Kerangka portal Guru BK (rancangan dasbor-guru-bk.html): KerangkaAdmin dengan menu, hitungan, logo, bilah atas, dan pencarian
// portal BK. Dipilih FullLayout lewat pilihKerangka untuk akun berportal Guru BK, di portalnya dan di halaman Presensi.
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import KerangkaAdmin from '../admin-sekolah/KerangkaAdmin.jsx';
import { pakaiIsiDesainPresensi } from '../../theme/admin/rute.js';
import { PORTAL_BK_PRESENSI, PORTAL_KERANGKA_BK } from './portalKerangkaBk.js';

const KerangkaBk = ({ halaman }) => {
  const presensi = pakaiIsiDesainPresensi(useLocation().pathname);
  return <KerangkaAdmin halaman={halaman} portal={presensi ? PORTAL_BK_PRESENSI : PORTAL_KERANGKA_BK} />;
};

KerangkaBk.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaBk;
