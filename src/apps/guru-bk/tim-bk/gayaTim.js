import { FONT_ISI, RADIUS } from '../tampilan/tokenBk';

/** Panel bergaris Tim BK (rancangan .tm-lp dan .tm-rp). */
export const kotakTim = (t) => ({
  border: `1px solid ${t.garis}`,
  borderRadius: `${RADIUS}px`,
  bgcolor: t.kertas,
  minWidth: 0,
});

/** Tombol teks kecil: "Atur ulang" dan "Tampilkan semua" (rancangan .tm-clr). */
export const gayaTombolTeks = (t) => ({
  minHeight: 40,
  px: '8px',
  borderRadius: '8px',
  color: t.m600,
  font: `600 13px/1 ${FONT_ISI}`,
  whiteSpace: 'nowrap',
  '&:hover': { bgcolor: t.m50 },
  '&.Mui-focusVisible': { outline: `2px solid ${t.m500}`, outlineOffset: '2px' },
});
