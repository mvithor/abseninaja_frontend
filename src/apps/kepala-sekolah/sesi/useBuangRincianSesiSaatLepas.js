import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { adalahKunciRincianSesiKepsek } from './apiSesiKepsek.js';

// Penghitung milik halaman Sesi Mengajar SAJA (pola useBersihkanKinerjaSaatLepas): bila dipakai bersama halaman bernama
// lain, berpindah langsung antar keduanya membuat hitungan kembali ke 1 sebelum mikrotugas, dan tidak ada yang dibuang.
// Pembersihan ditunda satu mikrotugas supaya pasang ganda StrictMode tidak membuang data yang sedang dipakai.
let terpasang = 0;

/** Nama murid dan jurnal di rincian hanya hidup selama halaman terbuka. @param {string|number|null} userId */
export default function useBuangRincianSesiSaatLepas(userId) {
  const queryClient = useQueryClient();
  const idTerbaru = useRef(userId);
  idTerbaru.current = userId;

  useEffect(() => {
    terpasang += 1;
    return () => {
      terpasang -= 1;
      queueMicrotask(() => {
        if (terpasang !== 0) return;
        const saring = { predicate: (q) => adalahKunciRincianSesiKepsek(q.queryKey, idTerbaru.current ?? undefined) };
        queryClient.cancelQueries(saring);
        queryClient.removeQueries(saring);
      });
    };
  }, [queryClient]);
}
