// Tiga kartu angka di atas daftar tahun ajaran dan semester (rancangan .thn-kpi), memakai kartu angka bersama.
import PropTypes from 'prop-types';
import KartuAngka from '../../../waka-kurikulum/tampilan/KartuAngka.jsx';

const RingkasanAjaran = ({ butir }) => (
  // `.wk` hanya untuk gaya kartu angkanya (kartuAngka.css).
  <div className="wk">
    <div className="bm-kpi thn-kpi">
      {butir.map((b) => <KartuAngka key={b.label} label={b.label} angka={b.angka} keterangan={b.keterangan} />)}
    </div>
  </div>
);

RingkasanAjaran.propTypes = {
  /** Dari `ringkasanAjaran`. */
  butir: PropTypes.arrayOf(PropTypes.shape({
    label: PropTypes.string, angka: PropTypes.oneOfType([PropTypes.number, PropTypes.string]), keterangan: PropTypes.string,
  })).isRequired,
};

export default RingkasanAjaran;
