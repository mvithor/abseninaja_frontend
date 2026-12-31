import { useCallback, useEffect, useState } from 'react';

/**
 * Jeda tombol sesudah 429 (hormati `Retry-After`). Penghitung mundur hanya timer lokal, tanpa panggilan server.
 * @returns {{ sisaDetik: number, mulaiJeda: (ms: number) => void }}
 */
export default function useJedaTombol() {
  const [berakhirPada, setBerakhirPada] = useState(0);
  const [sisaDetik, setSisaDetik] = useState(0);

  useEffect(() => {
    if (!berakhirPada) return undefined;
    const hitung = () => {
      const sisa = Math.ceil((berakhirPada - Date.now()) / 1000);
      if (sisa <= 0) {
        setBerakhirPada(0);
        setSisaDetik(0);
        return true;
      }
      setSisaDetik(sisa);
      return false;
    };
    if (hitung()) return undefined;
    const pewaktu = setInterval(() => { if (hitung()) clearInterval(pewaktu); }, 1000);
    return () => clearInterval(pewaktu);
  }, [berakhirPada]);

  const mulaiJeda = useCallback((ms) => setBerakhirPada(Date.now() + ms), []);
  return { sisaDetik, mulaiJeda };
}
