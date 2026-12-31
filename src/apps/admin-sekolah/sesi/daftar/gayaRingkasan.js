// Kartu hitungan (.sx-tls, .sx-tl), spanduk (.sx-bn), bilah saringan (.sx-bar), dan catatan kaki (.sx-ft).
import { HURUF_JUDUL } from '../../../../theme/admin/token.js';
import { LEBAR_SEDANG, PONSEL } from './gayaDasar.js';

export function gayaRingkasan(t) {
  const w = t.admin.warna;
  const m = t.admin.merek;
  const telat = t.admin.status.terlambat;
  return {
    '& .sx-tls': {
      display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '16px',
      [LEBAR_SEDANG]: { gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' },
      [PONSEL]: { gap: '10px' },
    },
    '& .sx-tl': {
      display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', minWidth: 0, minHeight: 112,
      m: 0, p: '16px 20px', border: `1px solid ${w.garis}`, borderRadius: '12px', background: w.kertas,
      color: w.tinta900, textAlign: 'left', transition: 'background-color 140ms ease, border-color 140ms ease',
      '&:hover': { background: w.kabut },
      '&[aria-pressed="true"]': { background: m[50], borderColor: m[300] },
      [PONSEL]: { minHeight: 96, p: '12px 14px' },
    },
    '& .sx-tl-l': {
      display: 'flex', alignItems: 'center', gap: '8px', width: '100%', fontWeight: 600, fontSize: '13px',
      lineHeight: 1.4, color: w.tinta700, '& svg': { flex: 'none' },
    },
    '& .sx-tl-berlangsung svg, & .sx-tl-sudah_diisi svg': { color: m[600] },
    '& .sx-tl-belum_diisi svg': { color: telat },
    '& .sx-tl-belum_mulai svg': { color: w.tinta500 },
    '& .sx-tl[aria-pressed="true"] .sx-tl-l::after': {
      content: '"Disaring"', marginLeft: 'auto', fontSize: '14px', color: m[700],
      [PONSEL]: { display: 'none' },
    },
    '& .sx-tl-n': {
      mt: '6px', fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '30px', lineHeight: 1.2, color: w.tinta900,
      [PONSEL]: { fontSize: '26px' },
    },
    '& .sx-tl-c': { fontSize: '15px', lineHeight: 1.6, color: w.tinta500, [PONSEL]: { fontSize: '14px' } },

    '& .sx-bn': {
      display: 'flex', alignItems: 'center', gap: '12px', p: '14px 12px 14px 16px', borderRadius: '12px',
      background: m[50], fontSize: '15px', lineHeight: 1.5, color: w.tinta700,
      '& > svg': { flex: '0 0 18px', color: m[600] },
      '& > span': { flex: 1, minWidth: 0, overflowWrap: 'anywhere' },
      '& b': { color: w.tinta900 },
    },
    '& .sx-bn.sx-pn': { background: t.admin.penanda, '& > svg': { color: telat } },

    '& .sx-bar': {
      display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px', p: '16px 20px',
      [PONSEL]: { p: '12px' },
    },
    '& .sx-dd': { flex: '0 0 176px', minWidth: 0 },
    '& .sx-dd:nth-of-type(3)': { flexBasis: '216px' },
    '& .sx-dd:nth-of-type(4)': { flexBasis: '250px' },
    [PONSEL]: { '& .sx-bar .sx-dd': { flex: '1 1 calc(50% - 5px)' } },
    '& .sx-grow': { flex: 1, [PONSEL]: { display: 'none' } },
    '& .sx-hs': {
      fontSize: '15px', color: w.tinta500, whiteSpace: 'nowrap', '& b': { color: w.tinta900, fontWeight: 600 },
      [PONSEL]: { flex: '1 1 100%', order: 9 },
    },
    '& .sx-ft': {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap',
      p: '8px 20px 12px', fontSize: '15px', color: w.tinta500,
    },
  };
}
