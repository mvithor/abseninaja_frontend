// Dua ikon rancangan yang tidak ada padanannya di Tabler, dipakai lencana, kartu hitungan, dan panel rincian.
import PropTypes from 'prop-types';

const gambar = (d, { size, stroke }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const UKURAN = { size: PropTypes.number.isRequired, stroke: PropTypes.number.isRequired };

/** Lingkaran berisi segitiga putar. */
export const IkonBerlangsung = (props) => gambar('M12 3a9 9 0 1 0 0.01 0M10 8.5v7l6-3.5z', props);
IkonBerlangsung.propTypes = UKURAN;

/** Kalender bersilang untuk "Guru berhalangan" (ikon `calx` rancangan). */
export const IkonBerhalangan = (props) => gambar('M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16M10 14l4 4M14 14l-4 4', props);
IkonBerhalangan.propTypes = UKURAN;
