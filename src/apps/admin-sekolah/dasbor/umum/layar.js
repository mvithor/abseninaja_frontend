import { useEffect, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import { MEDIA } from '../../../../theme/admin/token.js';

export const PONSEL = `@media ${MEDIA.ponsel}`;
export const usePonsel = () => useMediaQuery(MEDIA.ponsel, { noSsr: true });

// Satu jam untuk seluruh halaman: semua bagian berganti menit (dan tanggal) pada detak yang sama.
const pendengarJam = new Set();
let pengaturJam = null;
let menitTersebar = null;
const menitKe = (waktu) => Math.floor(waktu.getTime() / 60_000);
const detak = (kini = new Date()) => {
  menitTersebar = menitKe(kini);
  pendengarJam.forEach((setel) => setel(kini));
};

/**
 * Waktu sekarang yang bergerak tiap menit, untuk status sesi dan "diajukan ... lalu". `berdetak` false: waktu saat
 * dipasang, tanpa berlangganan (untuk komponen berjumlah banyak yang belum memerlukan jam).
 */
export function useSekarang(berdetak = true) {
  const [sekarang, setSekarang] = useState(() => new Date());
  useEffect(() => {
    if (!berdetak) return undefined;
    pendengarJam.add(setSekarang);
    pengaturJam ??= setInterval(() => detak(), 60_000);
    // Bagian lain ikut hanya bila menitnya sudah berganti; kalau belum, cukup pemasang baru, supaya ratusan pemasang
    // tidak saling membangunkan.
    const kini = new Date();
    if (menitKe(kini) === menitTersebar) setSekarang(kini);
    else detak(kini);
    return () => {
      pendengarJam.delete(setSekarang);
      if (pendengarJam.size === 0) {
        clearInterval(pengaturJam);
        pengaturJam = null;
      }
    };
  }, [berdetak]);
  return sekarang;
}

/** Area sentuh 44 px untuk tombol kecil di kepala kartu. */
export const AKSI_KARTU = Object.freeze({ position: 'relative', '&::after': { content: '""', position: 'absolute', inset: '-5px 0' } });
