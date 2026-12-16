// Rute presensi pegawai dipakai semua pegawai. Halaman berdesain baru hanya untuk akun berkerangka guru (syarat yang sama
// dengan FullLayout); akun lain tetap memakai layar lama.
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { berkerangkaGuru } from 'src/portals/registry';

const PilihPresensi = ({ guru, lain }) => (useSelector((state) => berkerangkaGuru(state.user)) ? guru : lain);

PilihPresensi.propTypes = { guru: PropTypes.node.isRequired, lain: PropTypes.node.isRequired };

export default PilihPresensi;
