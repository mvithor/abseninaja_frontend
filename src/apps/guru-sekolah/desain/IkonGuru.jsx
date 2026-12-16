// Ikon halaman guru: goresan persis dari rancangan guru.html (peta GI).
import PropTypes from 'prop-types';

const GORES_GURU = Object.freeze({
  doc: 'M14 3v4a1 1 0 0 0 1 1h4M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2zM9 13h6M9 17h4',
  upl: 'M12 16V4M7 9l5-5l5 5M5 20h14',
  alt: 'M12 4l9 16H3zM12 10v4M12 17v.01',
  clk: 'M12 7v5l3 3M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0',
  chk: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M8.5 12.5l2.5 2.5l4.5-5',
  cal: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16',
  hg: 'M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z',
  eye: 'M2 12s3.6-7 10-7s10 7 10 7s-3.6 7-10 7S2 12 2 12M12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6',
  hist: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  clip: 'M21 11l-8.5 8.5a5 5 0 0 1-7-7L14 4a3.3 3.3 0 0 1 4.7 4.7L10 17.4a1.7 1.7 0 0 1-2.4-2.4L15 7.6',
  snd: 'M21 3L10 14M21 3l-7 18l-4-7l-7-4z',
  search: 'M10 3a7 7 0 1 0 0.01 0M21 21l-6-6',
  info: 'M12 3a9 9 0 1 0 0.01 0M12 8v.01M11 12h1v4h1',
  x: 'M6 6l12 12M18 6L6 18',
  book: 'M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2zM8 7h6M8 11h6',
  fp: 'M12 11a3 3 0 0 0-3 3c0 2 .5 4 1.5 6M12 7a7 7 0 0 0-7 7c0 2 .4 3.4 1 5M12 3a11 11 0 0 1 9 11c0 1.5-.2 3-.6 4M9 21c-.5-1.5-.8-3-.8-4.5a3.8 3.8 0 0 1 7.6 0c0 1.4.2 3 .8 4.2',
  lst: 'M9 6h11M9 12h11M9 18h11M4 6l1 1l2-2M4 12l1 1l2-2M4 18l1 1l2-2',
  bdg: 'M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5l4.5-5',
  users: 'M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8M3 21v-1a6 6 0 0 1 6-6a6 6 0 0 1 6 6v1M17 3.1a4 4 0 0 1 0 7.8M21 21v-1a6 6 0 0 0-4-5.6',
  pls: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M12 8v8M8 12h8',
  dash: 'M8 12h8',
  inn: 'M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5l-5-5M15 12H3',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5l-5-5M21 12H9',
  dl: 'M12 4v12M7 11l5 5l5-5M5 20h14',
  fold: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  cd: 'M6 9l6 6l6-6',
  cl: 'M15 6l-6 6l6 6',
  cr: 'M9 6l6 6l-6 6',
  no: 'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18zM8 12h8',
  pin: 'M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11zM12 12a2 2 0 1 0 0-4a2 2 0 0 0 0 4',
});

const IkonGuru = ({ nama, s = 18, w = 1.8 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={GORES_GURU[nama]} />
  </svg>
);

IkonGuru.propTypes = { nama: PropTypes.string.isRequired, s: PropTypes.number, w: PropTypes.number };

export const TiGuru = ({ nama, s = 20 }) => <span className="gr-ti"><IkonGuru nama={nama} s={s} w={1.8} /></span>;
TiGuru.propTypes = { nama: PropTypes.string.isRequired, s: PropTypes.number };

export default IkonGuru;
