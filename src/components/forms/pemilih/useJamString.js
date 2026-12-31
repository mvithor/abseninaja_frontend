import { useState } from 'react';
import { hmKeTanggal, jamKeHM } from './formatPemilih.js';

// Nilai yang diteruskan ke induk: 'HH.mm' (format jam di API), atau '' untuk kosong dan tidak sah.
export const jamUntukInduk = (tanggal) => jamKeHM(tanggal)?.replace(':', '.') ?? '';

// Sama dengan selaraskanTanggal: Date tidak sah dari ketikan parsial dipertahankan selama induk memegang ''.
export function selaraskanJam(lokal, nilai) {
  const dariInduk = hmKeTanggal(nilai);
  const selaras = jamUntukInduk(lokal) === jamUntukInduk(dariInduk);
  return { selaras, jam: selaras ? lokal : dariInduk };
}

// Pemilih jam yang state induknya string 'HH.mm' (kosong = '').
export default function useJamString(nilai, onChange) {
  const [lokal, setLokal] = useState(() => hmKeTanggal(nilai));
  const { selaras, jam } = selaraskanJam(lokal, nilai);
  if (!selaras) setLokal(jam);

  const ubah = (jamBaru) => {
    setLokal(jamBaru ?? null);
    onChange(jamUntukInduk(jamBaru));
  };

  return { value: jam, onChange: ubah };
}
