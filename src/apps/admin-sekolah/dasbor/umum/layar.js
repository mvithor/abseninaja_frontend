import { useEffect, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { MEDIA } from '../../../../theme/admin/token.js';

export const PONSEL = `@media ${MEDIA.ponsel}`;
export const usePonsel = () => useMediaQuery(MEDIA.ponsel, { noSsr: true });

// Satu jam untuk seluruh halaman: semua bagian berganti menit (dan tanggal) pada detak yang sama.
const pendengarJam = new Set();
let pengaturJam = null;
const detak = () => {
  const kini = new Date();
  pendengarJam.forEach((setel) => setel(kini));
};

/** Waktu sekarang yang bergerak tiap menit, untuk status sesi dan "diajukan ... lalu". */
export function useSekarang() {
  const [sekarang, setSekarang] = useState(() => new Date());
  useEffect(() => {
    pendengarJam.add(setSekarang);
    pengaturJam ??= setInterval(detak, 60_000);
    // Pemasang baru menyamakan semua bagian dengan waktunya.
    detak();
    return () => {
      pendengarJam.delete(setSekarang);
      if (pendengarJam.size === 0) {
        clearInterval(pengaturJam);
        pengaturJam = null;
      }
    };
  }, []);
  return sekarang;
}

/** Area sentuh 44 px untuk tombol kecil di kepala kartu. */
export const AKSI_KARTU = Object.freeze({ position: 'relative', '&::after': { content: '""', position: 'absolute', inset: '-5px 0' } });
