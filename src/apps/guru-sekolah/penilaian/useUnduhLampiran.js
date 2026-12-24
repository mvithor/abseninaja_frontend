// Pengunduh berkas privat yang dipakai layar Penilaian dan Tugas: permintaannya terikat sesi masuk dan dibatalkan saat
// barisnya dilepas.
import { useEffect, useRef, useState } from 'react';
import axiosInstance from '../../../utils/axiosInstance.js';
import { rekamSesi } from '../../../utils/cacheSesi.js';
import unduhLampiran from './unduhLampiran.js';

/** Klien GET yang tidak mengirim (atau mengulang) permintaan bila sesi masuk sudah berganti. */
export const klienSesi = (masihSah) => ({ get: (url, cfg) => axiosInstance.get(url, { ...cfg, sesiMasihSama: masihSah }) });

export default function useUnduhLampiran() {
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState('');
  const aktifRef = useRef(null);
  // Baris dilepas: unduhan yang masih berjalan dibatalkan dan tidak disimpan ke perangkat.
  useEffect(() => () => aktifRef.current?.abort(), []);

  const unduh = async (berkas) => {
    const pengontrol = new AbortController();
    aktifRef.current = pengontrol;
    const masihSah = rekamSesi();
    setSibuk(true);
    setGalat('');
    const pesan = await unduhLampiran(berkas, { klien: klienSesi(masihSah), signal: pengontrol.signal, masihSah });
    if (pengontrol.signal.aborted || !masihSah()) return;
    setGalat(pesan);
    setSibuk(false);
  };

  return { sibuk, galat, unduh };
}
