// Penyegaran nilai dari aplikasi sebelum keadaan RDM dibaca. Kegagalannya tidak menahan tab: hanya jadi catatan.
import { galatSegarkan, segarkanSekali } from '../nilai-aplikasi/segarkan.js';
import { ringkasSalin } from '../nilai-aplikasi/aturan.js';

export async function segarkanDulu({ kunci, kirim }) {
  try {
    const jawaban = await segarkanSekali({ kunci, kirim });
    if (jawaban?.dilewati === true) return { catatan: null, berubah: false };
    const hasil = ringkasSalin(jawaban?.salin);
    return {
      catatan: hasil.penting ? { severity: 'info', teks: `Nilai dari aplikasi diperbarui. ${hasil.teks}` } : null,
      berubah: hasil.berubah,
    };
  } catch (error) {
    const galat = galatSegarkan(error);
    return { catatan: galat.catatan, berubah: galat.muatUlang };
  }
}
