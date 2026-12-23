// Apakah ada lapisan modal terbuka (dialog, lembar, menu, popover; semuanya `Modal` MUI yang dipasang di body).
import { useLayoutEffect, useState } from 'react';

// Laci bertanda `data-toast-tetap` (rincian pengaduan BK) dikecualikan: toast aksinya tampil di atas laci.
export const PEMILIH_LAPISAN = '.MuiModal-root:not(.MuiModal-hidden):not([data-toast-tetap])';

/** `aktif`: hanya diamati selama ada yang perlu tahu. */
export function useAdaLapisan(aktif) {
  const [ada, setAda] = useState(false);
  useLayoutEffect(() => {
    if (!aktif) {
      setAda(false);
      return undefined;
    }
    const periksa = () => setAda(Boolean(globalThis.document?.querySelector(PEMILIH_LAPISAN)));
    periksa();
    if (!globalThis.MutationObserver || !globalThis.document?.body) return undefined;
    const pengamat = new globalThis.MutationObserver(periksa);
    pengamat.observe(globalThis.document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    return () => pengamat.disconnect();
  }, [aktif]);
  return ada;
}
