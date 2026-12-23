// Wadah halaman Waka berdesain: judul tab, kelas `.wk` beserta variabel warnanya, penyedia toast rancangan (dipakai bersama
// dasbor admin: `useToast` dari admin-sekolah/dasbor/umum/konteksToast.js), dan kolom isi dengan jarak antarbagian. Jarak
// tepi halaman diberi kerangka.
import PropTypes from 'prop-types';
import PageContainer from '../../../components/container/PageContainer.jsx';
import { PenyediaToast } from '../../admin-sekolah/dasbor/umum/Toast.jsx';
import { VARIABEL } from '../../kepala-sekolah/desain/variabel.js';
import './waka.css';

const HalamanWaka = ({ judul, keterangan, kelas = '', children }) => (
  <PageContainer title={judul} description={keterangan}>
    <PenyediaToast>
      <div className={`wk ${kelas}`.trim()} style={VARIABEL}>
        <div className="wk-ct">{children}</div>
      </div>
    </PenyediaToast>
  </PageContainer>
);

HalamanWaka.propTypes = {
  judul: PropTypes.string.isRequired, keterangan: PropTypes.string.isRequired, kelas: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export default HalamanWaka;
