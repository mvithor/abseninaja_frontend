// Tombol Masuk dan Pulang aktif sendiri: satu pemuatan ulang hari ini saat jam buka Masuk atau jam pulang tiba menurut
// waktu server, bukan polling.
// Jam perangkat hanya menentukan KAPAN memuat ulang (umur jawaban di cache); boleh tidaknya tetap dari jawaban server.
// Tidak dijadwalkan bila selisihnya lebih dari sehari, atau bila jawaban baru membawa jam server yang tidak maju
// (cache perantara atau jam server macet).
import { useEffect, useRef } from 'react';
import { aturanMasuk, aturanPulang } from './aturanPresensi.js';

const SEHARI_MS = 24 * 60 * 60 * 1000;

export default function useMuatSaatJamPulang({ data, dataUpdatedAt, refetch }, zonaSekolah) {
  // Keduanya tidak pernah berisi bersamaan: Masuk hanya saat BISA_MASUK, Pulang hanya saat SUDAH_MASUK.
  const tungguMs = aturanMasuk(data, zonaSekolah).tungguMs ?? aturanPulang(data, zonaSekolah).tungguMs;
  const jamServer = Date.parse(data?.waktu_server);
  const muat = useRef(refetch);
  muat.current = refetch;
  const terjadwal = useRef(null);
  useEffect(() => {
    if (tungguMs === null || tungguMs > SEHARI_MS) return undefined;
    const lalu = terjadwal.current;
    if (lalu && lalu.diterima !== dataUpdatedAt && jamServer <= lalu.jamServer) return undefined;
    terjadwal.current = { diterima: dataUpdatedAt, jamServer };
    const umur = Math.max(0, Date.now() - (dataUpdatedAt || Date.now()));
    // Satu detik cadangan supaya jam server sudah benar-benar lewat saat dibaca ulang.
    const pewaktu = setTimeout(() => muat.current(), Math.max(0, tungguMs - umur) + 1000);
    return () => clearTimeout(pewaktu);
  }, [tungguMs, jamServer, dataUpdatedAt]);
}
