// Unduhan PDF Arsip. Dipakai bersama bagian Arsip mana pun di bawah /api/v1/guru/arsip.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { ambilBlobBerkas, ekstrakGalatUnduh, picuUnduhBlob } from '../../../utils/unduhBerkas.js';
import { galatUnduhArsip, namaDariDisposition } from './arsipRekap.js';
import { pembatasUnduhArsip } from './pembatasUnduhArsip.js';

export default function useUnduhArsip() {
  const berjalan = useSyncExternalStore(pembatasUnduhArsip.langgan, pembatasUnduhArsip.berjalan);
  const jedaSampai = useSyncExternalStore(pembatasUnduhArsip.langgan, pembatasUnduhArsip.jedaSampai);
  const [galat, setGalat] = useState(null);
  const [, setDetak] = useState(0);

  useEffect(() => {
    if (jedaSampai <= Date.now()) return undefined;
    const pewaktu = setInterval(() => {
      setDetak((n) => n + 1);
      if (Date.now() >= jedaSampai) clearInterval(pewaktu);
    }, 1000);
    return () => clearInterval(pewaktu);
  }, [jedaSampai]);

  const sisaJeda = Math.max(0, Math.ceil((jedaSampai - Date.now()) / 1000));

  const unduh = async ({ kunci, asal, judul, jalur, namaCadangan }) => {
    const tiket = pembatasUnduhArsip.mulai(kunci);
    if (!tiket) return;
    setGalat(null);
    try {
      const hasil = await ambilBlobBerkas(
        { unduh: jalur, tipe: 'application/pdf', nama: namaCadangan },
        { namaDariHeader: namaDariDisposition },
      );
      picuUnduhBlob(hasil.blob, hasil.nama);
    } catch (error) {
      const info = await ekstrakGalatUnduh(error);
      const { pesan, jedaDetik } = galatUnduhArsip(info, error?.response?.headers);
      if (jedaDetik) pembatasUnduhArsip.tunda(tiket, jedaDetik);
      setGalat({ asal, pesan: `${judul}: ${pesan}` });
    } finally {
      pembatasUnduhArsip.selesai(tiket);
    }
  };

  return {
    berjalan,
    dikunci: Boolean(berjalan) || sisaJeda > 0,
    sisaJeda,
    galat,
    tutupGalat: () => setGalat(null),
    unduh,
  };
}
