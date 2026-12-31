// Ikon garis rancangan (peta P). Halaman yang butuh ikon lain dari rancangan menambahkannya di berkas halamannya sendiri
// lewat prop `d`, bukan di sini.
import PropTypes from 'prop-types';
import { GORES } from './goresIkon.js';

const Ikon = ({ nama, d, s = 18, w = 1.6, ...lain }) => (
  <svg
    width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round"
    strokeLinejoin="round" aria-hidden="true" {...lain}
  >
    <path d={d ?? GORES[nama]} />
  </svg>
);

Ikon.propTypes = { nama: PropTypes.string, d: PropTypes.string, s: PropTypes.number, w: PropTypes.number };

export default Ikon;
