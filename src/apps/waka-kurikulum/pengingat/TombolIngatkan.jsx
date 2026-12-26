// Tombol pengingat satu guru: "Ingatkan" lalu "Terkirim" (mati).
import PropTypes from 'prop-types';
import IkonWaka from '../tampilan/IkonWaka.jsx';

const TombolIngatkan = ({
  terkirim, sibuk = false, onKirim, teks = 'Ingatkan', teksTerkirim = 'Terkirim', label, kelas = 'dabt polos',
  ikon = 'lonceng',
}) => (
  <button type="button" className={kelas} disabled={terkirim || sibuk} aria-label={terkirim ? undefined : label} onClick={onKirim}>
    {(terkirim || ikon) && <IkonWaka nama={terkirim ? 'check' : ikon} s={16} w={2} />}
    {terkirim ? teksTerkirim : teks}
  </button>
);

TombolIngatkan.propTypes = {
  terkirim: PropTypes.bool.isRequired,
  sibuk: PropTypes.bool,
  onKirim: PropTypes.func.isRequired,
  teks: PropTypes.string,
  teksTerkirim: PropTypes.string,
  label: PropTypes.string,
  kelas: PropTypes.string,
  ikon: PropTypes.string,
};

export default TombolIngatkan;
