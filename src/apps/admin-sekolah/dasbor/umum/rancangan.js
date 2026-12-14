// Gaya lapisan melayang dasbor admin, angkanya disalin dari rancangan (kelas .dlg, .btn-p, .fld, .opt, dan kawannya).
// Warna dibaca dari `theme.admin`. `borderRadius` ditulis sebagai teks dan selalu eksplisit pada kotak bergaris:
// CSS global membulatkan setiap .MuiBox-root, dan angka di `sx` dikalikan radius tema.
import { HURUF_ISI, HURUF_JUDUL } from '../../../../theme/admin/token.js';
import { PONSEL } from './layar.js';

export const huruf = (ukuran, lebih) => ({ fontFamily: HURUF_ISI, fontSize: ukuran, ...lebih });
export const hurufJudul = (ukuran, lebih) => ({ fontFamily: HURUF_JUDUL, fontWeight: 600, fontSize: ukuran, lineHeight: 1.4, ...lebih });

export const sembunyi = Object.freeze({
  position: 'absolute', width: '1px', height: '1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap',
});

/** .btn-p (contained), .btn-s (outlined), .btn-t (text): dipasang pada wadah tombol kaki. */
export const tombolKaki = (t) => {
  const w = t.admin.warna;
  const m = t.admin.merek;
  return {
    '& .MuiButton-root': {
      position: 'relative', minHeight: 44, minWidth: 0, p: '0 20px', borderRadius: '12px', gap: '8px', whiteSpace: 'nowrap',
      ...huruf('14px', { fontWeight: 600, lineHeight: 1 }),
      [PONSEL]: { minHeight: 40, p: '0 16px', fontSize: '13px', '&::after': { content: '""', position: 'absolute', inset: '-2px 0' } },
    },
    '& .MuiButton-root .MuiButton-startIcon': { m: 0 },
    '& .MuiButton-root.MuiButton-contained': {
      border: 0, background: m[500], color: w.utamaTeks, boxShadow: 'none',
      '&:hover': { background: m[600], boxShadow: 'none' },
      '&:active': { background: m[800] },
      '&.Mui-disabled': { background: m[500], color: w.utamaTeks, opacity: 0.55 },
    },
    '& .MuiButton-root.MuiButton-outlined': {
      border: `1px solid ${m[500]}`, background: w.kertas, color: m[600],
      '&:hover': { background: m[50], borderColor: m[500], color: m[600] },
      '&:active': { background: m[100] },
      '&.Mui-disabled': { border: `1px solid ${m[500]}`, color: m[600], opacity: 0.55 },
    },
    '& .MuiButton-root.MuiButton-text': {
      border: 0, background: 'transparent', color: w.tinta700,
      '&:hover': { background: w.kabut, color: w.tinta700 },
      '&:active': { background: m[50] },
      '&.Mui-disabled': { color: w.tinta700, opacity: 0.55 },
    },
  };
};

/** .bt (tombol kecil di baris dan popover); `.bt.tolak` bila `tenang`. */
export const tombolKecil = (tenang) => (t) => {
  const w = t.admin.warna;
  const m = t.admin.merek;
  return {
    position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
    minHeight: 34, minWidth: 0, p: '0 14px', borderRadius: '6px', whiteSpace: 'nowrap',
    border: `1px solid ${tenang ? 'transparent' : m[500]}`,
    background: tenang ? 'transparent' : w.kertas,
    color: tenang ? w.tinta700 : m[600],
    ...huruf('13px', { fontWeight: 600, lineHeight: 1 }),
    '&::after': { content: '""', position: 'absolute', inset: '-5px -2px' },
    '&:hover': { background: tenang ? w.kabut : m[50] },
    '&.Mui-disabled': { opacity: 0.55 },
    [PONSEL]: { fontSize: '12.5px', minHeight: 36 },
  };
};

/** .inp dan .txa */
export const isianKotak = (t) => {
  const w = t.admin.warna;
  return {
    display: 'block', width: '100%', minHeight: 44, m: 0, p: '0 14px', border: `1px solid ${w.garisKontrol}`,
    borderRadius: '12px', background: w.kertas, color: w.tinta900, ...huruf('14px', { fontWeight: 400, lineHeight: 1.5 }),
    '&:hover': { borderColor: w.tinta700 },
    '&:focus': { outline: 0, borderColor: w.fokus, boxShadow: `0 0 0 3px ${w.cincinIsian}` },
    '&[aria-invalid="true"]': { borderColor: t.admin.status.alpa },
    [PONSEL]: { minHeight: 40, fontSize: '16px' },
  };
};

/** Pemilih tanggal dan jam bersama (MUI) disamakan dengan .inp. */
export const pemilihKotak = (t) => {
  const w = t.admin.warna;
  return {
    '& .MuiPickersOutlinedInput-root, & .MuiOutlinedInput-root': {
      height: 44, borderRadius: '12px', ...huruf('14px'), color: w.tinta900,
      [PONSEL]: { height: 40, fontSize: '16px' },
    },
    '& .MuiPickersOutlinedInput-notchedOutline, & .MuiOutlinedInput-notchedOutline': { borderColor: w.garisKontrol },
    '& .Mui-error .MuiPickersOutlinedInput-notchedOutline, & .Mui-error .MuiOutlinedInput-notchedOutline': {
      borderColor: t.admin.status.alpa,
    },
    '& .MuiPickersSectionList-root': { py: 0 },
  };
};

/** .prev */
export const kotakInfo = (t) => ({
  m: '4px 0 16px', p: '12px 14px', border: `1px solid ${t.admin.warna.garis}`, borderRadius: '12px', background: t.admin.warna.kabut,
  overflowWrap: 'anywhere',
});
