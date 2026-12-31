import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { adalahKunciDaftarBernama } from './apiKepalaSekolah.js';

/** Membatalkan permintaan yang berjalan dan membuang daftar perlu perhatian dan riwayat tindak lanjut (nama murid). */
export function buangDaftarBernama(queryClient, { userId } = {}) {
  const saring = { predicate: (q) => adalahKunciDaftarBernama(q.queryKey, userId) };
  queryClient.cancelQueries(saring);
  queryClient.removeQueries(saring);
}

// Jumlah halaman bernama yang sedang terpasang. React StrictMode (dev) memasang, melepas, lalu memasang lagi secara sinkron:
// pembersihan ditunda satu mikrotugas dan hanya berjalan bila SEMUA instansi sudah lepas, jadi mount ulang tidak membuang
// kueri yang baru dimulai dan tidak menimbulkan GET ganda atau putaran tanpa henti.
let terpasang = 0;

/**
 * Nama murid hanya hidup selama layarnya terbuka. Begitu halaman dilepas, apa pun sebabnya (tombol kembali atau POP, pindah
 * portal, pengalihan /forbidden, tautan langsung), daftar dan riwayat milik id aktif dibuang. Kembali ke halaman selalu
 * memulai dengan GET baru, sehingga hak akses diperiksa server dulu, tidak pernah dengan nama dari cache.
 *
 * @param {string|number|null} userId id akun aktif (kunci posisi kedua)
 */
export default function useBuangDaftarBernamaSaatLepas(userId) {
  const queryClient = useQueryClient();
  const idTerbaru = useRef(userId);
  idTerbaru.current = userId;

  useEffect(() => {
    terpasang += 1;
    return () => {
      terpasang -= 1;
      queueMicrotask(() => {
        if (terpasang === 0) buangDaftarBernama(queryClient, { userId: idTerbaru.current ?? undefined });
      });
    };
  }, [queryClient]);
}
