// Dua ikon menu rancangan kepala sekolah yang tidak ada di Tabler; goresannya disalin dari rancangan.
import PropTypes from 'prop-types';

const Gambar = ({ d, size = 24, stroke = 2, ...lain }) => (
  <svg
    width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
    strokeLinecap="round" strokeLinejoin="round" {...lain}
  >
    <path d={d} />
  </svg>
);
Gambar.propTypes = { d: PropTypes.string.isRequired, size: PropTypes.number, stroke: PropTypes.number };

export const IkonSesiMengajar = (props) => (
  <Gambar {...props} d="M3 5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1zM8 20h8M12 16v4M7 9h6M7 12h3" />
);

export const IkonKinerjaGuru = (props) => (
  <Gambar {...props} d="M12 15a6 6 0 1 0 0-12a6 6 0 0 0 0 12M8.2 13.9L7 22l5-3l5 3l-1.2-8.1" />
);
