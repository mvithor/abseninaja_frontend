import { useEffect, useRef } from 'react';

/**
 * Memilih elemen tujuan fokus sesudah pemuatan. Fokus hanya dipulihkan bila hilang (jatuh ke body atau wadah) dan pengguna
 * pernah berinteraksi di wadah (ada kontrol terakhir yang tercatat). Kontrol yang masih terpasang dan aktif didahulukan;
 * bila sudah terlepas (mis. tombol halaman yang hilang saat kartu memuat), tujuannya judul hasil (`cadangan`).
 * Fungsi murni supaya dapat diuji tanpa DOM.
 */
export function tentukanTargetFokus({
  aktif, body, wadah, terakhir, cadangan,
}) {
  const fokusHilang = !aktif || aktif === body || aktif === wadah;
  if (!fokusHilang || !terakhir) return null;
  const bisa = (el) => Boolean(el) && el.isConnected && typeof el.focus === 'function' && !el.disabled;
  if (bisa(terakhir)) return terakhir;
  return bisa(cadangan) ? cadangan : null;
}

/**
 * Kontrol terkunci saat memuat (`disabled`), dan peramban melepas fokus dari kontrol yang terkunci atau yang dilepas dari
 * DOM. Hook ini mencatat kontrol terakhir yang difokuskan di dalam `wadah`, lalu begitu pemuatan selesai mengembalikan
 * fokus ke kontrol itu, atau ke judul hasil (`cadangan`, ref) bila kontrolnya sudah tidak ada.
 *
 * @param {boolean} memuat pemuatan sedang berjalan
 * @param {{ current: HTMLElement | null }} [cadangan] ref judul hasil (perlu `tabIndex={-1}`)
 * @returns ref yang dipasang pada wadah kontrol
 */
export default function usePulihkanFokusSesudahMemuat(memuat, cadangan) {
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
    const target = tentukanTargetFokus({
      aktif: document.activeElement,
      body: document.body,
      wadah: wadah.current,
      terakhir: terakhir.current,
      cadangan: cadangan?.current,
    });
    if (target) target.focus();
  }, [memuat, cadangan]);

  return wadah;
}
