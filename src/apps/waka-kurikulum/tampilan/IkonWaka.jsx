// Ikon halaman Waka: goresan persis dari rancangan dasbor-waka-kurikulum.html (peta P). Halaman yang butuh ikon lain dari
// rancangan menambahkannya di berkas halamannya sendiri lewat prop `d`, bukan di sini.
import PropTypes from 'prop-types';
import { GORES_WAKA } from './goresWaka.js';

const IkonWaka = ({ nama, d, s = 18, w = 1.6, ...lain }) => (
  <svg
    width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true" {...lain}
  >
    <path d={d ?? GORES_WAKA[nama]} />
  </svg>
);

IkonWaka.propTypes = { nama: PropTypes.string, d: PropTypes.string, s: PropTypes.number, w: PropTypes.number };

export default IkonWaka;
