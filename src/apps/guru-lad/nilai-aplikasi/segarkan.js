// Penyegaran nilai aplikasi satu kelas, dengan jeda 15 detik per kelas seperti di server. Tanpa React dan axios.
import { daftarkanPendengarGenerasi } from '../../../utils/cacheSesi.js';
import { adalahHasilTidakPasti, teksServerAman } from '../../../utils/hasilTidakPasti.js';

export const JEDA_MS = 15_000;
/** Waktu kirim terakhir per (akun, kelas), bertahan walau tab ditutup lalu dibuka lagi. */
const terakhir = new Map();
daftarkanPendengarGenerasi(() => terakhir.clear());

/** Sisa jeda dalam detik; 0 berarti boleh mengirim. */
export function sisaJeda(kunci, sekarang = Date.now()) {
  const sisa = (terakhir.get(kunci) ?? -Infinity) + JEDA_MS - sekarang;
  return sisa > 0 ? Math.ceil(sisa / 1000) : 0;
}

/**
 * Kirim satu penyegaran bila jedanya sudah lewat. Jeda dicatat sebelum mengirim, sehingga panggilan ganda tidak terkirim;
 * permintaan yang gagal tidak memakan jeda (sama dengan server).
 */
export async function segarkanSekali({ kunci, kirim, sekarang = Date.now }) {
  const sisa = sisaJeda(kunci, sekarang());
  if (sisa > 0) return { dilewati: true, coba_lagi_detik: sisa };
  terakhir.set(kunci, sekarang());
  try {
    const jawaban = await kirim();
    const detik = Number(jawaban?.coba_lagi_detik);
    if (jawaban?.dilewati === true && detik > 0) terakhir.set(kunci, sekarang() - JEDA_MS + Math.min(detik * 1000, JEDA_MS));
    return jawaban;
  } catch (error) {
    terakhir.delete(kunci);
    throw error;
  }
}

const akhiri = (teks) => (/[.!?]$/.test(teks) ? teks : `${teks}.`);
const pesanServer = (error, cadangan) => akhiri(teksServerAman(error?.response?.data?.msg) ?? cadangan);

/**
 * Catatan untuk guru saat penyegaran gagal. `henti`: kelas ini tidak bisa disegarkan atau diatur tautannya lagi.
 * `muatUlang`: keadaan kelas di server mungkin berbeda dari yang tampil.
 */
export function galatSegarkan(error) {
  const status = error?.response?.status;
  const kode = error?.response?.data?.kode;
  const hasil = (severity, teks, henti = false, muatUlang = false) => ({ catatan: { severity, teks }, henti, muatUlang });
  if (adalahHasilTidakPasti(error)) {
    return hasil('warning', 'Nilai dari aplikasi belum pasti diperbarui karena server tidak menjawab. Coba Perbarui lagi.', false, true);
  }
  if (kode === 'SINKRON_BERJALAN') return hasil('info', 'Data kelas sedang diperbarui. Coba Perbarui sebentar lagi.');
  if (kode === 'SEMESTER_TIDAK_AKTIF') {
    return hasil('info', 'Kelas ini bukan pada semester yang aktif, jadi nilai dari aplikasi tidak diperbarui lagi.', true);
  }
  if (kode === 'KELAS_LEPAS') return hasil('warning', pesanServer(error, 'Kelas ini terputus dari Abseninaja'), true, true);
  if (status === 404 && kode === 'TIDAK_DITEMUKAN') return hasil('info', 'Nilai dari aplikasi belum tersedia di server ini.', true);
  if (status === 429) return hasil('warning', 'Server sedang sibuk. Coba Perbarui sebentar lagi.');
  return hasil('warning', `Nilai dari aplikasi tidak dapat diperbarui. ${pesanServer(error, 'Server belum dapat memprosesnya')}`, status === 403);
}
