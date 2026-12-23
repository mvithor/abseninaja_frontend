// Portal guru memakai kerangka admin sekolah (sidebar, bilah atas, drawer, selalu terang). Jenis komponennya sendiri,
// supaya urutan hook tidak tercampur dengan kerangka admin. Akun tanpa portal guru sekolah (hanya Arsip, boleh
// ditambah Presensi Pegawai) memakai portal berberanda sendiri, begitu juga akun yang hanya punya Presensi Pegawai.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { canAccessPortal, hanyaPortalPresensi } from 'src/portals/registry';
import { PORTAL_GURU, PORTAL_GURU_ARSIP } from './portalGuru.js';
import { PORTAL_PRESENSI_SAJA } from './portalPresensi.js';

const KerangkaGuru = ({ halaman }) => {
  // Kerangka ini hanya terpasang untuk akun berportal guru atau Arsip, atau akun khusus presensi: di luar yang terakhir,
  // tanpa portal guru sekolah berarti Arsip.
  const presensiSaja = useSelector((state) => hanyaPortalPresensi(state.user));
  const arsipSaja = useSelector((state) => !canAccessPortal(state.user, 'guru'));
  const bukanPresensi = arsipSaja ? PORTAL_GURU_ARSIP : PORTAL_GURU;
  return <KerangkaAdmin halaman={halaman} portal={presensiSaja ? PORTAL_PRESENSI_SAJA : bukanPresensi} />;
};

KerangkaGuru.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaGuru;
