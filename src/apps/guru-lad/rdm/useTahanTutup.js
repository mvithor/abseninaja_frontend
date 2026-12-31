import { useEffect } from 'react';

/** Peringatan peramban bila halaman ditutup saat masih ada isian belum tersimpan. */
export default function useTahanTutup(kotor) {
  useEffect(() => {
    if (!kotor) return undefined;
    const tahan = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', tahan);
    return () => window.removeEventListener('beforeunload', tahan);
  }, [kotor]);
}
