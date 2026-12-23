import PropTypes from 'prop-types';
import { IconChevronDown } from '@tabler/icons-react';

// Pilihan tunggal dari daftar tarik-turun bawaan peramban (nyaman di ponsel).
const PilihanDaftar = ({ id, opsi, nilai, onChange, galat }) => (
  <span className="dasel">
    <select id={id} className="inp" value={nilai ?? ''} onChange={(e) => onChange(e.target.value)} aria-invalid={galat ? true : undefined}>
      <option value="" disabled>Pilih jawaban</option>
      {opsi.map((o) => <option key={o.kode} value={o.kode}>{o.label}</option>)}
    </select>
    <IconChevronDown size={18} aria-hidden="true" />
  </span>
);

PilihanDaftar.propTypes = {
  id: PropTypes.string.isRequired,
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  galat: PropTypes.string,
};

export default PilihanDaftar;
