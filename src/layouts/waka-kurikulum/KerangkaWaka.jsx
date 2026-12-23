// Portal Waka Kurikulum memakai kerangka admin sekolah (sidebar, bilah atas, drawer, selalu terang). Halaman tanpa
// rancangan menerima tema dan jarak semula. Jenis komponennya sendiri, supaya urutan hook tidak tercampur dengan kerangka lain.
import PropTypes from 'prop-types';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { PORTAL_KERANGKA_WAKA } from './portalKerangkaWaka.js';

const KerangkaWaka = ({ halaman }) => <KerangkaAdmin halaman={halaman} portal={PORTAL_KERANGKA_WAKA} />;

KerangkaWaka.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaWaka;
