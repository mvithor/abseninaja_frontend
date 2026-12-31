// Kerangka halaman Presensi dan Unduh untuk pegawai tanpa kerangka guru, kepala sekolah, Waka, atau BK (mis. kepala jurusan
// atau guru LAD saja). Jenis komponennya sendiri: menunya memakai hook, menu akun khusus presensi tidak.
import PropTypes from 'prop-types';
import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin';
import { PORTAL_PEGAWAI } from './portalPegawai.js';

const KerangkaPegawai = ({ halaman }) => <KerangkaAdmin halaman={halaman} portal={PORTAL_PEGAWAI} />;

KerangkaPegawai.propTypes = { halaman: PropTypes.node.isRequired };

export default KerangkaPegawai;
