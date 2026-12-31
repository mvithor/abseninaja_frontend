// Goresan ikon menu rancangan BK (IC pada skrip dasbor-guru-bk.html). Ukuran dan tebal garis diatur MenuAdmin (20 dan 1,6).
// Ikon Dashboard sama dengan rancangan guru.
import { createElement } from 'react';
import { IkonDasbor } from '../guru-sekolah/ikonMenu.jsx';

const buat = (d) => function Ikon({ size = 24, stroke = 2, ...lain }) {
  return createElement(
    'svg',
    {
      width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: stroke,
      strokeLinecap: 'round', strokeLinejoin: 'round', ...lain,
    },
    createElement('path', { d }),
  );
};

export const IkonBk = Object.freeze({
  dasbor: IkonDasbor,
  peta: buat('M11 18l-2-1l-6 3V7l6-3l6 3l6-3v7.5M9 4v13M15 7v5.5M14 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0M20.2 19.2L22 21'),
  // Menu ini tidak ada di rancangan: murid dengan tanda seru, goresan setara ikon lain.
  perhatian: buat('M9 11a4 4 0 1 0 0-8a4 4 0 0 0 0 8M3 21v-1a6 6 0 0 1 6-6h2M19 12v5M19 21v.01'),
  pengaduan: buat('M4 21V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H8l-4 4M12 8v3M12 14v.01'),
  jadwal: buat('M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM16 3v4M8 3v4M4 11h16M8 15h2v2H8z'),
  jurnal: buat('M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1M9 4v16M13 8h3M13 12h3'),
  riwayat: buat('M12 8v4l2 2M3.05 11a9 9 0 1 1 .5 4M3 4v7h7'),
  tim: buat('M10 13a2 2 0 1 0 4 0a2 2 0 1 0-4 0M8 21v-1a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1M15 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 10h2a2 2 0 0 1 2 2v1M5 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M3 13v-1a2 2 0 0 1 2-2h2'),
});
