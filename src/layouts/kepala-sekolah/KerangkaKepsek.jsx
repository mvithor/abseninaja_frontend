// Portal kepala sekolah memakai kerangka admin sekolah apa adanya (sidebar, bilah atas, drawer, latar kertas, selalu
// terang). Jenis komponennya sendiri, supaya urutan hook tidak tercampur dengan kerangka admin.
import PropTypes from 'prop-types';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { PORTAL_KEPSEK } from './portalKepsek.js';

const KerangkaKepsek = ({ halaman }) => <KerangkaAdmin halaman={halaman} portal={PORTAL_KEPSEK} />;

KerangkaKepsek.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaKepsek;
