// Gaya menu samping bertingkat, angkanya disalin dari rancangan sidebar (14 Des 2026, garis pemandu opsi A).
// styled biasa, bukan Box: CssBaseline lama membulatkan sudut SETIAP .MuiBox-root.
import { Link } from 'react-router-dom';
import { styled } from '@mui/material';
import { HURUF_JUDUL } from '../../theme/admin/token.js';
import { transisiCepat } from './gayaBersama.js';

const bukanProp = (daftar) => ({ shouldForwardProp: (p) => !daftar.includes(p) });

export const Gulir = styled('nav')(({ theme }) => ({
  flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '0 16px 16px',
  scrollbarWidth: 'thin', scrollbarColor: `${theme.admin.warna.garis} transparent`,
}));

export const LabelGrup = styled('div')(({ theme }) => ({
  margin: '18px 8px 6px', fontFamily: theme.typography.fontFamily, fontSize: '0.75rem', fontWeight: 600, lineHeight: 1.4,
  color: theme.admin.warna.tinta500,
}));

export const GarisGrup = styled('div')(({ theme }) => ({ height: 1, margin: '10px 14px', background: theme.admin.warna.garis }));

/** `tingkat` 2 dan 3 bergaris pemandu di kiri. */
export const Daftar = styled('ul', bukanProp(['tingkat']))(({ theme, tingkat }) => ({
  listStyle: 'none', margin: 0, padding: 0,
  ...(tingkat > 1 && {
    margin: tingkat === 2 ? '0 0 4px 21px' : '0 0 2px 10px', paddingLeft: 12, borderLeft: `1px solid ${theme.admin.warna.garis}`,
  }),
  '&[hidden]': { display: 'none' },
}));

const gayaButir = ({ theme, tingkat, ciut, laci, jalur }) => {
  const w = theme.admin.warna;
  const m = theme.admin.merek;
  return {
    position: 'relative', display: 'flex', alignItems: 'center', gap: 10, boxSizing: 'border-box', width: '100%',
    minHeight: tingkat === 1 || laci ? 44 : 40, margin: '0 0 2px', padding: ciut ? 0 : '0 10px', border: 0,
    borderRadius: tingkat === 1 ? 12 : 10, background: 'transparent', color: w.tinta700,
    justifyContent: ciut ? 'center' : 'flex-start',
    fontFamily: theme.typography.fontFamily, fontSize: tingkat === 1 ? '0.875rem' : '0.8125rem', fontWeight: 400,
    lineHeight: 1.3, textAlign: 'left', textDecoration: 'none', cursor: 'pointer', transition: transisiCepat,
    '& [data-ikon]': { flex: '0 0 20px', color: w.tinta700 },
    '& [data-teks]': { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    '& [data-panah]': { flex: '0 0 16px', color: w.tinta500, transition: 'transform 140ms ease' },
    '&[aria-expanded="true"] [data-panah]': { transform: 'rotate(180deg)' },
    // Induk halaman yang sedang dibuka.
    ...(jalur && {
      color: w.tinta900, fontWeight: 600, '& [data-ikon]': { flex: '0 0 20px', color: ciut ? m[600] : m[500] },
      ...(ciut && { background: m[100] }),
    }),
    '&:hover': { background: jalur && ciut ? m[100] : w.kabut },
    '&:active': { background: m[50] },
    '&:focus-visible': { outline: `2px solid ${m[500]}`, outlineOffset: -2 },
    '&[aria-current], &[aria-current]:hover': {
      background: m[100], color: m[800], fontWeight: 600, '& [data-ikon]': { color: m[500] },
    },
    ...(tingkat > 1 && {
      '&[aria-current]::before': {
        content: '""', position: 'absolute', left: -13, top: 8, bottom: 8, width: 3, borderRadius: 2, background: m[500],
      },
    }),
  };
};

const PROP_BUTIR = ['tingkat', 'ciut', 'laci', 'jalur'];
export const Tombol = styled('button', bukanProp(PROP_BUTIR))(gayaButir);
export const Tautan = styled(Link, bukanProp(PROP_BUTIR))(gayaButir);

export const Angka = styled('span')(({ theme }) => ({
  flex: '0 0 auto', fontSize: '0.8125rem', fontWeight: 600, lineHeight: 1, color: theme.admin.warna.tinta500,
  fontVariantNumeric: 'tabular-nums',
}));

/** Hitungan induk tingkat pertama yang tertutup: menempel di sudut ikon (ciut: sudut kanan tombol). */
export const Lencana = styled('span', bukanProp(['ciut']))(({ theme, ciut }) => ({
  position: 'absolute', top: 3, ...(ciut ? { right: 8 } : { left: 22 }), boxSizing: 'border-box', display: 'flex',
  alignItems: 'center', justifyContent: 'center', minWidth: ciut ? 18 : 16, height: ciut ? 18 : 16, padding: '0 4px',
  borderRadius: 6, background: theme.admin.merek[100], color: theme.admin.merek[800], fontSize: '0.6875rem', fontWeight: 600,
  lineHeight: 1, fontVariantNumeric: 'tabular-nums',
}));

export const Panel = styled('div')(({ theme }) => ({
  position: 'fixed', zIndex: theme.zIndex.modal, boxSizing: 'border-box', width: 264, maxHeight: 'calc(100vh - 24px)',
  overflowY: 'auto', padding: 8, border: `1px solid ${theme.admin.warna.garis}`, borderRadius: 12,
  background: theme.admin.warna.kertas, color: theme.admin.warna.tinta900, boxShadow: theme.admin.bayanganMenu,
  fontFamily: theme.typography.fontFamily,
}));

export const KepalaPanel = styled('div')(({ theme }) => ({
  padding: '8px 10px 6px', fontFamily: HURUF_JUDUL, fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.4,
  color: theme.admin.warna.tinta900,
}));

export const JudulPanel = styled('div')(({ theme }) => ({
  padding: '10px 10px 4px', fontSize: '0.75rem', fontWeight: 600, lineHeight: 1.4, color: theme.admin.warna.tinta500,
}));

export const ButirPanel = styled(Link, bukanProp(['dalam']))(({ theme, dalam }) => {
  const w = theme.admin.warna;
  const m = theme.admin.merek;
  return {
    display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '0 10px', paddingLeft: dalam ? 22 : 10,
    borderRadius: 10, color: w.tinta700, fontSize: '0.8125rem', lineHeight: 1.6, textDecoration: 'none',
    '& [data-teks]': { flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
    '&:hover': { background: w.kabut },
    '&:focus-visible': { outline: `2px solid ${m[500]}`, outlineOffset: -2 },
    '&[aria-current], &[aria-current]:hover': { background: m[100], color: m[800], fontWeight: 600 },
  };
});
