// Keadaan kosong dan gagal (.sx-em), kerangka memuat (.sx-sk), dan langkah "belum ada jadwal" (.su).
import { HURUF_JUDUL } from '../../../../theme/admin/token.js';
import { PONSEL } from './gayaDasar.js';

export function gayaKosong(t) {
  const w = t.admin.warna;
  const m = t.admin.merek;
  return {
    '& .sx-em': {
      display: 'flex', flexDirection: 'column', alignItems: 'center', p: '64px 24px', textAlign: 'center',
      '& h2': { m: '16px 0 4px', fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '16px', lineHeight: 1.4 },
      '& p': { maxWidth: 460, m: 0, fontSize: '14px', lineHeight: 1.6, color: w.tinta500, overflowWrap: 'anywhere' },
      [PONSEL]: { p: '40px 16px' },
    },
    '& .sx-em.sx-xs': { p: '48px 24px', [PONSEL]: { p: '40px 16px' } },
    '& .sx-ei': {
      display: 'flex', alignItems: 'center', justifyContent: 'center', width: 64, height: 64, borderRadius: '16px',
      background: m[50], color: m[600],
    },
    '& .sx-em.sx-er .sx-ei': { background: t.admin.penanda, color: t.admin.status.terlambat },
    '& .sx-ea': { mt: '20px' },
  };
}

export function gayaKerangka(t) {
  const w = t.admin.warna;
  return {
    '& .sx-sk': {
      p: '8px 0 12px', overflow: 'hidden',
      '& i': {
        display: 'block', height: 14, borderRadius: '6px', background: w.kabut,
        animation: t.admin.kurangiGerak ? 'none' : 'sxs 1.3s ease-in-out infinite',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      },
      '@keyframes sxs': { '50%': { opacity: 0.45 } },
    },
    '& .sx-skt, & .sx-skr': {
      display: 'grid', gridTemplateColumns: '100px minmax(0, 1.2fr) minmax(0, 1.4fr) 140px', gap: '16px', p: '18px 20px',
      [PONSEL]: { gridTemplateColumns: '70px minmax(0, 1fr)', gap: '12px', '& i:nth-of-type(n+3)': { display: 'none' } },
    },
    '& .sx-skt': { background: w.kabut, p: '12px 20px', '& i': { background: w.garis, height: 12 } },
    '& .sx-sk i.sx-w3': { width: '80%' },
    '& .sx-sk i.sx-w4': { width: '70%', borderRadius: '8px', height: 24 },
  };
}

export function gayaLangkah(t) {
  const w = t.admin.warna;
  const m = t.admin.merek;
  return {
    '& .sx-su': {
      p: '24px 28px', [PONSEL]: { p: '16px 14px' },
      '& h2': { m: 0, fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: '18px', lineHeight: 1.4, [PONSEL]: { fontSize: '15px' } },
      '& .sx-sub': { m: '2px 0 16px', fontSize: '15px', color: w.tinta500, [PONSEL]: { fontSize: '14px' } },
    },
    '& .sx-su ol': { listStyle: 'none', m: '8px 0 0', p: 0 },
    '& .sx-su li': {
      display: 'grid', gridTemplateColumns: '32px minmax(0, 1fr) minmax(0, auto)', gap: '4px 16px', alignItems: 'start',
      p: '14px 16px', m: '0 -16px', borderTop: `1px solid ${w.garis}`,
      [PONSEL]: { gridTemplateColumns: '32px minmax(0, 1fr)', p: '14px 12px', m: '0 -12px' },
    },
    '& .sx-su li:first-of-type': { borderTop: 0 },
    '& .sx-su li.sx-kini': { background: m[50], borderRadius: '12px', borderTopColor: 'transparent' },
    '& .sx-su li.sx-kini + li': { borderTopColor: 'transparent' },
    '& .sx-sn': {
      display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: '50%',
      border: `1.5px solid ${w.garisKontrol}`, color: w.tinta700, fontWeight: 600, fontSize: '13px', lineHeight: 1,
    },
    '& .sx-selesai .sx-sn': { background: m[600], borderColor: m[600], color: w.utamaTeks },
    '& .sx-kini .sx-sn': { borderColor: m[600], color: m[700] },
    '& .sx-terkunci .sx-sn': { borderColor: w.garis, background: w.kabut, color: w.tinta500 },
    '& .sx-jdl': {
      pt: '3px', fontWeight: 600, fontSize: '14px', lineHeight: 1.5,
      '& .sx-no': { fontWeight: 400, color: w.tinta500 },
      '& small': { ml: '8px', fontWeight: 600, fontSize: '12px', lineHeight: 1, color: m[700] },
    },
    '& .sx-terkunci .sx-jdl': { color: w.tinta700 },
    '& .sx-ds': { fontSize: '15px', lineHeight: 1.55, color: w.tinta500 },
    '& .sx-sac': {
      display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px', minHeight: 32,
      [PONSEL]: { gridColumn: 2, justifySelf: 'start', justifyContent: 'flex-start', minHeight: 0 },
    },
    '& .sx-su a.sx-btn': {
      m: '-6px 0', p: '0 20px', fontSize: '14px', border: `1px solid ${m[500]}`, color: m[600],
      '&:hover': { background: m[50], borderColor: m[500] },
      [PONSEL]: { m: 0, minHeight: 40, p: '0 16px', fontSize: '13px' },
    },
    '& .sx-kunci': {
      display: 'inline-flex', alignItems: 'flex-start', gap: '6px', pt: '5px', fontSize: '15px', lineHeight: 1.45,
      color: w.tinta500, whiteSpace: 'nowrap', '& svg': { flex: '0 0 14px', mt: '3px' },
      [PONSEL]: { pt: 0, whiteSpace: 'normal' },
    },
  };
}
