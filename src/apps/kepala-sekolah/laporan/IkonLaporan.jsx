// Ikon Laporan Bulanan dan Laporan Kalender: goresan persis dari rancangan. Ikon yang sudah ada di desain bersama dipakai
// ulang dari sana; yang khusus laporan dicatat di sini supaya berkas desain bersama tidak berubah.
import PropTypes from 'prop-types';
import { GORES } from '../desain/Ikon';

const GORES_LAPORAN = Object.freeze({
  door: 'M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18M15 12v.01',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M8 7h7',
  up: 'M12 19V5M6 11l6-6l6 6',
  dn: 'M12 5v14M6 13l6 6l6-6',
  eq: 'M5 12h14',
  alr: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  file: 'M14 3v4a1 1 0 0 0 1 1h4M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z',
  chk: 'M5 12l5 5L20 7',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  x: 'M6 6l12 12M18 6L6 18',
  pen: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  off: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M5.6 5.6l12.8 12.8',
  search: 'M11 4a7 7 0 1 0 0 14a7 7 0 0 0 0-14M21 21l-4.3-4.3',
});

const IkonLaporan = ({ nama, s = 16, w = 1.6, className }) => (
  <svg
    className={className} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
  >
    <path d={GORES_LAPORAN[nama] ?? GORES[nama]} />
  </svg>
);

IkonLaporan.propTypes = { nama: PropTypes.string.isRequired, s: PropTypes.number, w: PropTypes.number, className: PropTypes.string };

export default IkonLaporan;
