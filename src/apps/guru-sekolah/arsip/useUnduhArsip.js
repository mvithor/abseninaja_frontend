// Unduhan PDF Arsip. Dipakai bersama bagian Arsip mana pun di bawah /api/v1/guru/arsip.
import { useSyncExternalStore } from 'react';
import { ambilBlobBerkas, picuUnduhBlob } from '../../../utils/unduhBerkas.js';
import { namaDariDisposition } from './arsipRekap.js';
import { pembatasUnduhArsip } from './pembatasUnduhArsip.js';

export default function useUnduhArsip() {
  const berjalan = useSyncExternalStore(pembatasUnduhArsip.langgan, pembatasUnduhArsip.berjalan);

  const unduh = async ({ kunci, jalur, namaCadangan }) => {
    const tiket = pembatasUnduhArsip.mulai(kunci);
    if (!tiket) return;
    try {
      const hasil = await ambilBlobBerkas(
        { unduh: jalur, tipe: 'application/pdf', nama: namaCadangan },
        { namaDariHeader: namaDariDisposition },
      );
      picuUnduhBlob(hasil.blob, hasil.nama);
    } finally {
      pembatasUnduhArsip.selesai(tiket);
    }
  };

  return { berjalan, dikunci: Boolean(berjalan), unduh };
}
