// Ikon berkas rancangan (.ar-fl): lembar membulat bersudut lipat dengan label jenis. `word` untuk lampiran Word.
import PropTypes from 'prop-types';

const LembarPdf = ({ word = false }) => (
  <span className={word ? 'ar-fl word' : 'ar-fl'} aria-hidden="true">
    <span className="s"><i /><i /><i /></span>
    <b>{word ? 'DOCX' : 'PDF'}</b>
  </span>
);

LembarPdf.propTypes = { word: PropTypes.bool };

export default LembarPdf;
