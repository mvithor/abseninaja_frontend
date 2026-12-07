// Unduhan PDF Arsip. Dipakai bersama bagian Arsip mana pun di bawah /api/v1/guru/arsip.
import { ambilBlobBerkas, picuUnduhBlob } from '../../../utils/unduhBerkas.js';
import { namaDariDisposition } from './arsipRekap.js';

export default function useUnduhArsip() {
  const unduh = async ({ jalur, namaCadangan }) => {
    const hasil = await ambilBlobBerkas(
      { unduh: jalur, tipe: 'application/pdf', nama: namaCadangan },
      { namaDariHeader: namaDariDisposition },
    );
    picuUnduhBlob(hasil.blob, hasil.nama);
  };

  return { unduh };
}
