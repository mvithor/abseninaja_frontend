import PropTypes from 'prop-types';
import PemilihTanggal from './PemilihTanggal';
import useTanggalString from './useTanggalString';

// PemilihTanggal untuk state string 'YYYY-MM-DD' (kosong = ''). Props lain diteruskan ke PemilihTanggal.
const IsianTanggalString = ({ nilai, onChange, ...lainnya }) => {
  const pemilih = useTanggalString(nilai, onChange);
  return <PemilihTanggal {...lainnya} value={pemilih.value} onChange={pemilih.onChange} />;
};

IsianTanggalString.propTypes = {
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};

export default IsianTanggalString;
