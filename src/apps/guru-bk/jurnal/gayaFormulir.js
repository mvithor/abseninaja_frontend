// Gaya isian formulir catatan (rancangan .fld, .inp, .txa).
import { FONT_ISI, PONSEL_BK, RADIUS } from '../tampilan/tokenBk';

/** Isian rancangan pada komponen isian bersama. */
export const gayaIsian = (t) => ({
  '& .MuiOutlinedInput-root, & .MuiPickersOutlinedInput-root': {
    minHeight: 44,
    borderRadius: `${RADIUS}px`,
    bgcolor: t.kertas,
    color: t.t9,
    font: `400 14px/1.5 ${FONT_ISI}`,
    [PONSEL_BK]: { fontSize: '16px' },
  },
  '& .MuiOutlinedInput-input:not(textarea)': { py: '10px', px: '14px', height: 'auto' },
  '& .MuiOutlinedInput-root.MuiInputBase-multiline': { p: '10px 14px', minHeight: 96, alignItems: 'flex-start' },
  // Jarak dalam hanya dari bingkai; tema memberi padding lagi pada textarea.
  '& .MuiOutlinedInput-root textarea.MuiInputBase-inputMultiline': { p: 0 },
  '& .MuiOutlinedInput-root.MuiAutocomplete-inputRoot': { p: '2px 40px 2px 6px' },
  '& .MuiOutlinedInput-notchedOutline, & .MuiPickersOutlinedInput-notchedOutline': { borderColor: t.t4 },
  '& .Mui-error .MuiOutlinedInput-notchedOutline': { borderColor: t.darurat },
});

export const gayaLabel = { display: 'block', m: '0 0 6px', font: `600 13px/1.4 ${FONT_ISI}` };
