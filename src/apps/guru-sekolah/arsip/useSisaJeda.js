// Hitung mundur dari jeda server (Retry-After); mulai ulang tiap galat baru muncul (`kunci` berubah).
import { useEffect, useState } from 'react';

export default function useSisaJeda(detik, kunci) {
  const [sisa, setSisa] = useState(0);
  useEffect(() => {
    setSisa(detik ?? 0);
    if (!detik) return undefined;
    const pewaktu = setInterval(() => setSisa((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(pewaktu);
  }, [detik, kunci]);
  return sisa;
}
