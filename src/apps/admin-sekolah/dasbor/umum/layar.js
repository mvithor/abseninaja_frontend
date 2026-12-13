import { useEffect, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { MEDIA } from '../../../../theme/admin/token.js';

export const PONSEL = `@media ${MEDIA.ponsel}`;
export const usePonsel = () => useMediaQuery(MEDIA.ponsel, { noSsr: true });

/** Waktu sekarang yang bergerak tiap menit, untuk status sesi dan "diajukan ... lalu". */
export function useSekarang(selangMs = 60_000) {
  const [sekarang, setSekarang] = useState(() => new Date());
  useEffect(() => {
    const pengatur = setInterval(() => setSekarang(new Date()), selangMs);
    return () => clearInterval(pengatur);
  }, [selangMs]);
  return sekarang;
}

/** Area sentuh 44 px untuk tombol kecil di kepala kartu. */
export const AKSI_KARTU = Object.freeze({ position: 'relative', '&::after': { content: '""', position: 'absolute', inset: '-5px 0' } });
