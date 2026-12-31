// Gaya bersama daftar sesi, disalin dari rancangan (gaya.css): kartu, tombol (.btn, .lk), dan batas lebar layar.
// Dipasang sebagai satu gaya pada wadah, jadi baris yang ratusan tetap elemen biasa. Warna dibaca dari `theme.admin`.
import { HURUF_ISI, MEDIA } from '../../../../theme/admin/token.js';

export const PONSEL = `@media ${MEDIA.ponsel}`;
export const SEDANG = '@media (max-width:900px)';
export const LEBAR_SEDANG = '@media (max-width:1100px)';

export const fokus = (t) => ({ outline: `2px solid ${t.admin.warna.fokus}`, outlineOffset: '2px' });

export function gayaDasar(t) {
  const w = t.admin.warna;
  const m = t.admin.merek;
  return {
    fontFamily: HURUF_ISI,
    fontSize: '14px',
    lineHeight: 1.6,
    color: w.tinta900,
    '& button, & a.sx-btn': { fontFamily: 'inherit', cursor: 'pointer', textDecoration: 'none' },
    '& button:focus-visible, & a.sx-btn:focus-visible': fokus(t),
    '& .sx-card': { minWidth: 0, border: `1px solid ${w.garis}`, borderRadius: '12px', background: w.kertas },
    '& .sx-btn': {
      display: 'inline-flex', alignItems: 'center', gap: '8px', minHeight: 44, p: '0 16px', borderRadius: '12px',
      border: `1px solid ${w.garis}`, background: w.kertas, color: w.tinta900, fontWeight: 600, fontSize: '13px', lineHeight: 1,
      whiteSpace: 'nowrap',
      '&:hover': { background: w.kabut, borderColor: w.garisKontrol },
      '&:active': { background: m[50] },
    },
    '& .sx-btn.sx-pri': {
      border: 0, color: w.utamaTeks, background: t.admin.gradasiMerek,
      '&:hover': { border: 0, background: t.admin.gradasiMerekHover },
      '&:active': { filter: 'brightness(.95)' },
    },
    '& .sx-lk': {
      flex: 'none', minHeight: 44, p: '0 4px', m: 0, border: 0, background: 'transparent', color: m[600],
      fontWeight: 600, fontSize: '13px', lineHeight: 1,
      '&:hover': { textDecoration: 'underline' },
    },
  };
}
