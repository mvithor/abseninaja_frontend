// Rute presensi pegawai dipakai semua pegawai. Halaman berdesain baru hanya untuk akun berkerangka guru (syarat yang sama
// dengan FullLayout): guru, Arsip, dan akun yang hanya mengisi presensi. Akun lain tetap memakai layar lama.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { Navigate } from 'react-router-dom';
import { berkerangkaGuru, hanyaPortalPresensi } from 'src/portals/registry';
import { AKAR_PRESENSI_PEGAWAI } from 'src/theme/admin/rute';

const PilihPresensi = ({ guru, lain }) => (
  useSelector((state) => berkerangkaGuru(state.user) || hanyaPortalPresensi(state.user)) ? guru : lain
);

PilihPresensi.propTypes = { guru: PropTypes.node.isRequired, lain: PropTypes.node.isRequired };

/** Halaman milik akun yang hanya mengisi presensi (Unduh); akun lain dialihkan ke halaman presensi. */
export const KhususPresensi = ({ children }) => (
  useSelector((state) => hanyaPortalPresensi(state.user)) ? children : <Navigate to={AKAR_PRESENSI_PEGAWAI} replace />
);

KhususPresensi.propTypes = { children: PropTypes.node.isRequired };

export default PilihPresensi;
