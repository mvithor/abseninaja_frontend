import PropTypes from 'prop-types';

// Pilihan tunggal pendek dalam satu baris (golongan darah, SIM).
const PilihanSegmen = ({ opsi, nilai, onChange, ariaLabel }) => (
  <div role="radiogroup" aria-label={ariaLabel} className={`dasm s${opsi.length}`}>
    {opsi.map((o) => (
      <button key={o.kode} type="button" role="radio" aria-checked={nilai === o.kode} onClick={() => onChange(o.kode)}>
        {o.label}
      </button>
    ))}
  </div>
);

PilihanSegmen.propTypes = {
  opsi: PropTypes.arrayOf(PropTypes.shape({ kode: PropTypes.string, label: PropTypes.string })).isRequired,
  nilai: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  ariaLabel: PropTypes.string,
};

export default PilihanSegmen;
