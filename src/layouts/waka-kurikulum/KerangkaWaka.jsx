// Portal Waka Kurikulum memakai kerangka admin sekolah (sidebar, bilah atas, drawer, selalu terang). Halaman tanpa
// rancangan menerima tema dan jarak semula. Jenis komponennya sendiri, supaya urutan hook tidak tercampur dengan kerangka lain.
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { pakaiIsiDesainPresensi } from '../../theme/admin/rute.js';
import { PORTAL_KERANGKA_WAKA, PORTAL_WAKA_PRESENSI } from './portalKerangkaWaka.js';

const KerangkaWaka = ({ halaman }) => {
  const presensi = pakaiIsiDesainPresensi(useLocation().pathname);
  return <KerangkaAdmin halaman={halaman} portal={presensi ? PORTAL_WAKA_PRESENSI : PORTAL_KERANGKA_WAKA} />;
};

KerangkaWaka.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaWaka;
