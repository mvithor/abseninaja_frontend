import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { bersihkanKinerjaGuru } from './penjagaKinerjaGuru.js';

// Jumlah halaman Kinerja Guru yang sedang terpasang. React StrictMode (dev) memasang, melepas, lalu memasang lagi
// secara sinkron: pembersihan ditunda satu mikrotugas dan hanya berjalan bila SEMUA instansi sudah lepas, jadi mount ulang
// tidak membuang kueri yang baru dimulai dan tidak menimbulkan GET ganda atau putaran tanpa henti.
let terpasang = 0;

/**
 * Jaring pengaman utama privasi: saat komponen akar halaman Kinerja Guru dilepas, apa pun sebabnya (kembali lewat riwayat,
 * pengalihan /forbidden, pindah portal, tautan langsung), permintaan yang berjalan dibatalkan dan keluarga kunci Kinerja Guru
 * milik id yang sedang aktif dibuang. Pindah tab DI DALAM halaman tidak melepas akar, jadi cache tab tetap dipakai.
 * Kembali ke halaman ini selalu memulai dengan GET baru, tidak pernah dengan hasil lama.
 *
 * @param {string|number|null} userId id akun aktif (kunci posisi kedua)
 */
export default function useBersihkanKinerjaSaatLepas(userId) {
  const queryClient = useQueryClient();
  const idTerbaru = useRef(userId);
  idTerbaru.current = userId;

  useEffect(() => {
    terpasang += 1;
    return () => {
      terpasang -= 1;
      queueMicrotask(() => {
        if (terpasang === 0) bersihkanKinerjaGuru(queryClient, { userId: idTerbaru.current ?? undefined });
      });
    };
  }, [queryClient]);
}
