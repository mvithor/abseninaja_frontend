// Ikon halaman kepala sekolah: goresan persis dari rancangan.
import PropTypes from 'prop-types';

export const GORES = Object.freeze({
  arr: 'M5 12h14M13 6l6 6l-6 6', chev: 'M6 9l6 6l6-6', ref: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
  dl: 'M14 3v4a1 1 0 0 0 1 1h4M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2zM12 11v6M9 14l3 3l3-3',
  cal: 'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16',
  userp: 'M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8M3 21v-1a6 6 0 0 1 6-6h1M16 19h6M19 16v6',
  clock: 'M12 7v5l3 3M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0',
  okc: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M8.5 12.5l2.5 2.5l4.5-5',
  alc: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M12 8v4M12 16v.01',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2', tbl: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14',
  users: 'M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8M3 21v-1a6 6 0 0 1 6-6a6 6 0 0 1 6 6v1M17 3.1a4 4 0 0 1 0 7.8M21 21v-1a6 6 0 0 0-4-5.6',
  grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', ok: 'M5 12l5 5l9-10',
  info: 'M12 3a9 9 0 1 0 0.01 0M12 8v.01M11 12h1v4h1',
  play: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M10 8.5l5.5 3.5l-5.5 3.5z',
  off: 'M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8M3 21v-1a6 6 0 0 1 6-6h1M16 16l5 5M21 16l-5 5',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8M3 12h1M12 3v1M20 12h1M12 20v1M5.6 5.6l.7.7M18.4 5.6l-.7.7M17.7 17.7l.7.7M6.3 17.7l-.7.7',
  right: 'M9 6l6 6l-6 6',
  x: 'M6 6l12 12M18 6L6 18',
  kirim: 'M21 3L10 14M21 3l-7 18l-4-7l-7-4z',
  dok: 'M14 3v4a1 1 0 0 0 1 1h4M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2zM9 13h6M9 17h4',
  plus: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M12 8v8M8 12h8',
  tanya: 'M3 12a9 9 0 1 0 18 0a9 9 0 0 0-18 0M12 17v.01M9.1 9.2a3 3 0 0 1 5.8 1c0 2-3 2.3-3 4.3',
  cari: 'M10 3a7 7 0 1 0 0.01 0M21 21l-6-6',
  riwayat: 'M3 12a9 9 0 1 0 3-6.7M3 4v5h5M12 7v5l3 2',
  ubah: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  pin: 'M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11zM12 12a2 2 0 1 0 0-4a2 2 0 0 0 0 4',
});

const Ikon = ({ nama, s = 16, w = 1.6, className }) => (
  <svg
    className={className} width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
  >
    <path d={GORES[nama]} />
  </svg>
);

Ikon.propTypes = { nama: PropTypes.string.isRequired, s: PropTypes.number, w: PropTypes.number, className: PropTypes.string };

export default Ikon;
