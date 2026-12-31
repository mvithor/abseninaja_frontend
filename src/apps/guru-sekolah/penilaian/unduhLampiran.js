// Unduh satu lampiran jawaban. Berkas baru disimpan ke perangkat bila, saat blob tiba, dialognya masih terbuka dan sesi
// masuknya masih sama (pola sama dengan unduhan Arsip).
import { ambilBlobBerkas, ekstrakGalatUnduh, picuUnduhBlob } from '../../../utils/unduhBerkas.js';

/** @returns {Promise<string>} pesan galat untuk ditampilkan; kosong bila berhasil atau hasilnya tidak berlaku lagi. */
export default async function unduhLampiran(berkas, { klien, signal, masihSah, picu = picuUnduhBlob }) {
  const berlaku = () => !signal.aborted && masihSah();
  try {
    const hasil = await ambilBlobBerkas(berkas, { klien, signal });
    if (berlaku()) picu(hasil.blob, hasil.nama);
    return '';
  } catch (error) {
    const info = await ekstrakGalatUnduh(error);
    return berlaku() ? info.pesan : '';
  }
}
