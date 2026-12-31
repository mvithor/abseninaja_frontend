// Kaki daftar berukuran halaman tetap: rentang baris dan tombol halaman. `halaman` mulai 0. Tidak tampil bila cukup satu halaman.
import PropTypes from 'prop-types';
import TablePaginationActions from '../../../components/table-pagination-actions/TablePaginationActions.jsx';
import { rentangBaris } from '../../../components/ui/barisPerHalaman.js';
import './kakiHalaman.css';

const KakiHalaman = ({ total, halaman, perHalaman, onHalaman }) => (total > perHalaman ? (
  <div className="khal">
    <span aria-live="polite">{rentangBaris({ total, halaman, perHalaman })}</span>
    <TablePaginationActions count={total} page={halaman} rowsPerPage={perHalaman} onPageChange={(_e, baru) => onHalaman(baru)} />
  </div>
) : null);
KakiHalaman.propTypes = {
  total: PropTypes.number.isRequired, halaman: PropTypes.number.isRequired, perHalaman: PropTypes.number.isRequired,
  onHalaman: PropTypes.func.isRequired,
};

export default KakiHalaman;
