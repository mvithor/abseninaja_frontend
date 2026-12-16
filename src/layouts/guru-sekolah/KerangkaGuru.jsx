// Portal guru memakai kerangka admin sekolah (sidebar, bilah atas, drawer, selalu terang). Jenis komponennya sendiri,
// supaya urutan hook tidak tercampur dengan kerangka admin. Akun tanpa portal guru sekolah (hanya Arsip, boleh
// ditambah Presensi Pegawai) memakai portal berberanda sendiri.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { canAccessPortal } from 'src/portals/registry';
import { PORTAL_GURU, PORTAL_GURU_ARSIP } from './portalGuru.js';

const KerangkaGuru = ({ halaman }) => {
  // Kerangka ini hanya terpasang untuk akun berportal guru atau Arsip: tanpa portal guru sekolah, berarti Arsip.
  const arsipSaja = useSelector((state) => !canAccessPortal(state.user, 'guru'));
  return <KerangkaAdmin halaman={halaman} portal={arsipSaja ? PORTAL_GURU_ARSIP : PORTAL_GURU} />;
};

KerangkaGuru.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaGuru;
