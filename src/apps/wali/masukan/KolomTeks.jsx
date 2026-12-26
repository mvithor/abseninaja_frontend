import PropTypes from 'prop-types';

// Kolom teks: huruf 16px di ponsel (mencegah zoom otomatis iOS), tanpa koreksi otomatis untuk nama tempat.
const KolomTeks = ({ id, nilai, onChange, placeholder, label, galat, maks = 100, multiline = false }) => {
  const Kolom = multiline ? 'textarea' : 'input';
  return (
    <Kolom
      id={id}
      className={multiline ? 'txa' : 'inp'}
      type={multiline ? undefined : 'text'}
      value={nilai ?? ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      maxLength={maks}
      aria-label={label}
      aria-invalid={galat ? true : undefined}
      autoCapitalize="words"
      autoCorrect="off"
    />
  );
};

KolomTeks.propTypes = {
  id: PropTypes.string,
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  label: PropTypes.string.isRequired,
  galat: PropTypes.string,
  maks: PropTypes.number,
  multiline: PropTypes.bool,
};

export default KolomTeks;
