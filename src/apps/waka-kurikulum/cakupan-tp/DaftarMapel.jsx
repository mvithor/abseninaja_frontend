// Kolom kiri: satu baris per pengampu, dikelompokkan per kelas. Jumlah halaman mengikuti server (paling banyak 50 mapel kelas).
import PropTypes from 'prop-types';
import TablePaginationActions from '../../../components/table-pagination-actions/TablePaginationActions.jsx';
import { rentangBaris } from '../../../components/ui/barisPerHalaman.js';
import { adaTp, persen } from './aturanCakupanTp.js';

export const Batang = ({ bagian, semua }) => (
  <span className="cp-bar" aria-hidden="true"><i style={{ width: `${persen(bagian, semua) ?? 0}%` }} /></span>
);
Batang.propTypes = { bagian: PropTypes.number, semua: PropTypes.number };

const DaftarMapel = ({ baris, terpilih, onPilih, total, halaman, perHalaman, onHalaman }) => (
  <div className="cp-ls">
    {baris.map((b, i) => (
      <div key={b.kunci} className="cp-grup">
        {b.kelas !== baris[i - 1]?.kelas && <h3>{b.kelas}</h3>}
        <button type="button" className="cp-i" aria-current={b.kunci === terpilih} onClick={() => onPilih(b.kunci)}>
          <span>
            <b>{b.mapel}</b>
            <small>{b.pengampu.nama}</small>
          </span>
          <span className="cp-in">
            {adaTp(b.pengampu) ? (
              <>
                <b>{`${b.pengampu.tercakup} dari ${b.pengampu.jumlah_tp}`}</b>
                <Batang bagian={b.pengampu.tercakup} semua={b.pengampu.jumlah_tp} />
              </>
            ) : <small>Belum ada TP</small>}
          </span>
        </button>
      </div>
    ))}
    {total > perHalaman && (
      <div className="cp-hal">
        <span aria-live="polite">{rentangBaris({ total, halaman, perHalaman })}</span>
        <TablePaginationActions count={total} page={halaman} rowsPerPage={perHalaman} onPageChange={(_e, baru) => onHalaman(baru)} />
      </div>
    )}
  </div>
);
DaftarMapel.propTypes = {
  baris: PropTypes.array.isRequired, terpilih: PropTypes.string, onPilih: PropTypes.func.isRequired,
  total: PropTypes.number.isRequired, halaman: PropTypes.number.isRequired, perHalaman: PropTypes.number.isRequired,
  onHalaman: PropTypes.func.isRequired,
};

export default DaftarMapel;
