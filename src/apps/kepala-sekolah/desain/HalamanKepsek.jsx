// Wadah halaman kepala sekolah berdesain: kelas `.kp` beserta variabel warnanya. Jarak tepi diberi kerangka.
import PropTypes from 'prop-types';
import PageContainer from '../../../components/container/PageContainer.jsx';
import { VARIABEL } from './variabel.js';
import './dasar.css';
import './dasar2.css';

const HalamanKepsek = ({ judul, keterangan, kelas = '', children }) => (
  <PageContainer title={judul} description={keterangan}>
    <div className={`kp ${kelas}`.trim()} style={VARIABEL}>{children}</div>
  </PageContainer>
);

HalamanKepsek.propTypes = {
  judul: PropTypes.string.isRequired, keterangan: PropTypes.string.isRequired, kelas: PropTypes.string, children: PropTypes.node.isRequired,
};

export default HalamanKepsek;
