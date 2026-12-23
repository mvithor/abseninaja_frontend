// Ukuran kendali di dalam laci pengaduan (rancangan .ad-dr .btn-p, .btn-s, dan pemicu dropdown).
import { KASAR_BK, PONSEL_BK } from '../../tampilan/tokenBk';

export const GAYA_TOMBOL_LACI = {
  minHeight: 40,
  px: '16px',
  fontSize: 15,
  [PONSEL_BK]: { minHeight: 40, fontSize: 15 },
  [KASAR_BK]: { minHeight: 44 },
};

export const GAYA_DROPDOWN_LACI = { minHeight: 40, [KASAR_BK]: { minHeight: 44 } };
