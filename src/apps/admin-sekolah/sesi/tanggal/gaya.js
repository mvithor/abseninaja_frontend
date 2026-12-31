// Gaya tombol navigasi tanggal dan tautan "Hari ini", angkanya dari rancangan (.btn, .lk). Warna dari `theme.admin`.
// `borderRadius` berupa teks: angka di `sx` dikalikan radius tema.
import { huruf } from '../../dasbor/umum/rancangan.js';

/** .btn */
export const gayaTombol = (t) => {
  const w = t.admin.warna;
  return {
    display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: 44, p: '0 16px',
    border: `1px solid ${w.garis}`, borderRadius: '12px', background: w.kertas, color: w.tinta900, whiteSpace: 'nowrap',
    ...huruf('13px', { fontWeight: 600, lineHeight: 1 }),
    '&:hover': { background: w.kabut, borderColor: w.garisKontrol },
    '&:active': { background: t.admin.merek[50] },
  };
};

/** .lk */
export const gayaTautan = (t) => ({
  flex: 'none', minHeight: 44, p: '0 4px', borderRadius: '6px', color: t.admin.merek[600],
  ...huruf('13px', { fontWeight: 600, lineHeight: 1 }),
  '&:hover': { textDecoration: 'underline' },
});
