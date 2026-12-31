// Kerangka akun yang hanya mengisi presensi pegawai. Jenis komponennya sendiri, terpisah dari KerangkaGuru: menunya tidak
// memakai hook, menu guru memakainya, jadi persona yang berubah selagi halaman terbuka harus memasang ulang KerangkaAdmin.
import PropTypes from 'prop-types';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { PORTAL_PRESENSI_SAJA } from './portalPresensi.js';

const KerangkaPresensi = ({ halaman }) => <KerangkaAdmin halaman={halaman} portal={PORTAL_PRESENSI_SAJA} />;

KerangkaPresensi.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaPresensi;
