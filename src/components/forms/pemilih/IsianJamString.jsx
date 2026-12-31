import PropTypes from 'prop-types';
import PemilihJam from './PemilihJam';
import useJamString from './useJamString';

// PemilihJam untuk state string 'HH.mm' (kosong = ''). Props lain diteruskan ke PemilihJam.
const IsianJamString = ({ nilai, onChange, ...lainnya }) => {
  const pemilih = useJamString(nilai, onChange);
  return <PemilihJam {...lainnya} value={pemilih.value} onChange={pemilih.onChange} />;
};

IsianJamString.propTypes = {
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
};

export default IsianJamString;
