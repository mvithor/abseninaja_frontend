// Menu saringan rancangan (.bm-dd): dipakai Beban Mengajar dan Cakupan TP. Nilai '' = semua.
import PropTypes from 'prop-types';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown.jsx';

const Saringan = ({ id, label, nilai, opsi, onPilih }) => (
  <div className="bm-dd">
    <Dropdown
      id={id}
      label={label}
      teks={opsi.find((o) => o.nilai === nilai)?.teks ?? opsi[0].teks}
      // Nilai opsi menu tidak boleh kosong; "semua" diwakili tanda sendiri.
      opsi={opsi.map((o) => ({ nilai: o.nilai || '__semua', teks: o.teks, dipilih: o.nilai === nilai }))}
      onPilih={(v) => onPilih(v === '__semua' ? '' : v)}
      abaikanPilihUlang
    />
  </div>
);
Saringan.propTypes = {
  id: PropTypes.string.isRequired, label: PropTypes.string.isRequired, nilai: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.shape({ nilai: PropTypes.string, teks: PropTypes.string })).isRequired,
  onPilih: PropTypes.func.isRequired,
};

export default Saringan;
