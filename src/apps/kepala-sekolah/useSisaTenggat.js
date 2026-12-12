import { useEffect, useState, useSyncExternalStore } from 'react';
import { penyimpanTenggat } from './tenggat.js';

/** Sisa detik tenggat `Retry-After` untuk cakupan tertentu; menghitung mundur tiap detik dan 0 bila tidak ada tenggat. */
export default function useSisaTenggat(...cakupan) {
  const versi = useSyncExternalStore(penyimpanTenggat.langgan, penyimpanTenggat.versi, penyimpanTenggat.versi);
  const [, setTik] = useState(0);
  const sisa = penyimpanTenggat.sisaDetik(...cakupan);
  useEffect(() => {
    if (sisa <= 0) return undefined;
    const waktu = setTimeout(() => setTik((n) => n + 1), 1000);
    return () => clearTimeout(waktu);
  }, [sisa, versi]);
  return sisa;
}
