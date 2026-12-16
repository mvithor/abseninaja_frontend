// Tombol Pulang aktif sendiri: satu pemuatan ulang hari ini saat jam pulang tiba menurut waktu server, bukan polling.
// Jam perangkat hanya menentukan KAPAN memuat ulang (umur jawaban di cache); boleh tidaknya tetap dari jawaban server.
import { useEffect, useRef } from 'react';
import { aturanPulang } from './aturanPresensi.js';

export default function useMuatSaatJamPulang({ data, dataUpdatedAt, refetch }) {
  const { tungguMs } = aturanPulang(data);
  const muat = useRef(refetch);
  muat.current = refetch;
  useEffect(() => {
    if (tungguMs === null) return undefined;
    const umur = Math.max(0, Date.now() - (dataUpdatedAt || Date.now()));
    // Satu detik cadangan supaya jam server sudah benar-benar lewat saat dibaca ulang.
    const pewaktu = setTimeout(() => muat.current(), Math.max(0, tungguMs - umur) + 1000);
    return () => clearTimeout(pewaktu);
  }, [tungguMs, dataUpdatedAt]);
}
