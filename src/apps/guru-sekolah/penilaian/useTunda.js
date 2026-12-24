import { useEffect, useState } from 'react';

/** Nilai yang dipakai sesudah guru berhenti mengetik, supaya pencarian tidak mengirim satu permintaan per huruf. */
export default function useTunda(nilai, ms = 400) {
  const [hasil, setHasil] = useState(nilai);
  useEffect(() => {
    const waktu = setTimeout(() => setHasil(nilai), ms);
    return () => clearTimeout(waktu);
  }, [nilai, ms]);
  return hasil;
}
