// Pilihan tunggal rancangan (.bm-dd) di atas Dropdown bersama. `opsi`: `[[nilai, teks]]`.
import PropTypes from 'prop-types';
import Dropdown from '../dasbor/umum/Dropdown.jsx';

const PilihSatu = ({ id, label, nilai, opsi, onPilih, sedang = false }) => (
  <div className={sedang ? 'ds-pilih sedang' : 'ds-pilih'}>
    <Dropdown
      id={id}
      label={label}
      teks={(opsi.find(([v]) => v === nilai) ?? opsi[0])[1]}
      opsi={opsi.map(([v, teks]) => ({ nilai: v, teks, dipilih: v === nilai }))}
      onPilih={onPilih}
      abaikanPilihUlang
    />
  </div>
);

PilihSatu.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  nilai: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.array).isRequired,
  onPilih: PropTypes.func.isRequired,
  sedang: PropTypes.bool,
};

export default PilihSatu;
