// Pemulihan fokus papan ketik saat menu disusun ulang. Menu bisa berubah di tengah sesi (mis. fiturAktif dari /konteks
// tiba): tautan yang tetap tersedia dipertahankan oleh React (tipe komponen stabil), tetapi bila item yang sedang
// berfokus sendiri hilang, browser menjatuhkan fokus ke <body>. Hook ini memindahkannya ke tetangga terdekat.
import { useEffect, useRef } from 'react';

const SELEKTOR = '[data-nav-id]';

/**
 * Target fokus bila item `idFokus` hilang. `urutan` = id item yang terlihat saat fokus terakhir tercatat, `sekarang` =
 * id yang terlihat kini. Pilihan: item sebelumnya yang masih ada (terdekat dahulu), lalu item sesudahnya, lalu null.
 */
export function pilihTargetFokus(urutan, idFokus, sekarang) {
  if (!Array.isArray(urutan) || !Array.isArray(sekarang) || idFokus == null) return null;
  if (sekarang.includes(idFokus)) return idFokus;
  const indeks = urutan.indexOf(idFokus);
  if (indeks === -1) return sekarang[0] ?? null;
  for (let i = indeks - 1; i >= 0; i -= 1) if (sekarang.includes(urutan[i])) return urutan[i];
  for (let i = indeks + 1; i < urutan.length; i += 1) if (sekarang.includes(urutan[i])) return urutan[i];
  return null;
}

/** Id semua item menu yang dapat difokuskan di dalam `akar`, berurutan menurut DOM. */
export const idItemTerlihat = (akar) => (
  Array.from(akar.querySelectorAll(SELEKTOR)).map((el) => el.getAttribute('data-nav-id'))
);

/**
 * Memasang pemulihan fokus pada daftar menu di `ref`. `tanda` berubah setiap kali susunan menu berubah (teks id item).
 * Tidak mengambil fokus dari pengguna: hanya bertindak bila fokus tadinya di dalam menu dan kini hilang (di <body>).
 */
export function usePertahankanFokusMenu(ref, tanda) {
  const terakhir = useRef({ id: null, urutan: [] });

  useEffect(() => {
    const akar = ref.current;
    if (!akar) return undefined;
    const catat = (e) => {
      const el = e.target?.closest?.(SELEKTOR);
      if (el) terakhir.current = { id: el.getAttribute('data-nav-id'), urutan: idItemTerlihat(akar) };
    };
    akar.addEventListener('focusin', catat);
    return () => akar.removeEventListener('focusin', catat);
  }, [ref]);

  useEffect(() => {
    const akar = ref.current;
    const { id, urutan } = terakhir.current;
    if (!akar || id == null) return;
    const sekarang = idItemTerlihat(akar);
    if (sekarang.includes(id)) {
      terakhir.current = { id, urutan: sekarang };
      return;
    }
    const aktif = typeof document === 'undefined' ? null : document.activeElement;
    const fokusHilang = !aktif || aktif === document.body;
    terakhir.current = { id: null, urutan: sekarang };
    if (!fokusHilang) return;
    const target = pilihTargetFokus(urutan, id, sekarang);
    if (target == null) return;
    const el = Array.from(akar.querySelectorAll(SELEKTOR)).find((n) => n.getAttribute('data-nav-id') === target);
    el?.focus();
  }, [ref, tanda]);
}
