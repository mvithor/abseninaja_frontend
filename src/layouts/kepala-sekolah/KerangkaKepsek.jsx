// Portal kepala sekolah memakai kerangka admin sekolah apa adanya (sidebar, bilah atas, drawer, latar kertas, selalu
// terang). Jenis komponennya sendiri, supaya urutan hook tidak tercampur dengan kerangka admin.
import PropTypes from 'prop-types';
import { useLocation } from 'react-router-dom';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { AKAR_KEPSEK, rapikanJalur } from '../../theme/admin/rute.js';
import { PORTAL_KEPSEK, PORTAL_KEPSEK_LUAR } from './portalKepsek.js';

const KerangkaKepsek = ({ halaman }) => {
  const rapi = rapikanJalur(useLocation().pathname);
  const diPortal = rapi === AKAR_KEPSEK || rapi.startsWith(`${AKAR_KEPSEK}/`);
  return <KerangkaAdmin halaman={halaman} portal={diPortal ? PORTAL_KEPSEK : PORTAL_KEPSEK_LUAR} />;
};

KerangkaKepsek.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaKepsek;
