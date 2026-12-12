import { useEffect, useRef } from 'react';

/**
 * Kontrol terkunci saat memuat (`disabled`), dan peramban melepas fokus dari kontrol yang terkunci. Hook ini mencatat
 * kontrol terakhir yang difokuskan di dalam `wadah`, lalu mengembalikan fokus ke sana begitu pemuatan selesai, selama
 * fokus tidak dipindahkan pengguna ke tempat lain (fokus jatuh ke body atau ke wadah itu sendiri).
 *
 * @param {boolean} memuat pemuatan sedang berjalan
 * @returns ref yang dipasang pada wadah kontrol
 */
export default function usePulihkanFokusSesudahMemuat(memuat) {
  const wadah = useRef(null);
  const terakhir = useRef(null);
  const sebelumnya = useRef(memuat);

  useEffect(() => {
    const el = wadah.current;
    if (!el || typeof el.addEventListener !== 'function') return undefined;
    const catat = (e) => { terakhir.current = e.target; };
    el.addEventListener('focusin', catat);
    return () => el.removeEventListener('focusin', catat);
  }, []);

  useEffect(() => {
    const baruSelesai = sebelumnya.current && !memuat;
    sebelumnya.current = memuat;
    if (!baruSelesai || typeof document === 'undefined') return;
    const target = terakhir.current;
    const aktif = document.activeElement;
    const fokusHilang = !aktif || aktif === document.body || aktif === wadah.current;
    if (fokusHilang && target && target.isConnected && typeof target.focus === 'function' && !target.disabled) {
      target.focus();
    }
  }, [memuat]);

  return wadah;
}
