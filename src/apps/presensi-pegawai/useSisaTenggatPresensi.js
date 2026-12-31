import { useEffect, useState, useSyncExternalStore } from 'react';
import { penyimpanTenggatPresensi } from './tenggatPresensi.js';

/** Sisa detik tenggat bacaan presensi untuk `cakupan`; menghitung mundur tiap detik, 0 bila tidak ada tenggat. */
export default function useSisaTenggatPresensi(cakupan) {
  const langgan = penyimpanTenggatPresensi.langgan;
  const versi = useSyncExternalStore(langgan, penyimpanTenggatPresensi.versi, penyimpanTenggatPresensi.versi);
  const [, setTik] = useState(0);
  const sisa = typeof cakupan === 'string' ? penyimpanTenggatPresensi.sisaDetik(cakupan) : 0;
  useEffect(() => {
    if (sisa <= 0) return undefined;
    const waktu = setTimeout(() => setTik((n) => n + 1), 1000);
    return () => clearTimeout(waktu);
  }, [sisa, versi]);
  return sisa;
}
