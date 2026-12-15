import { useState } from 'react';

export const BARIS_AWAL = 10;

/** Sepuluh baris dulu, lalu semua (kaki daftar rancangan). */
export const useBarisTampil = (baris) => {
  const [semua, setSemua] = useState(false);
  return { tampil: semua ? baris : baris.slice(0, BARIS_AWAL), semua, alih: () => setSemua((v) => !v), jumlah: baris.length };
};
