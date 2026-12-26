// Penyegaran nilai aplikasi satu kelas, dengan jeda 15 detik per kelas seperti di server. Tanpa React dan axios.
import { daftarkanPendengarGenerasi } from '../../../utils/cacheSesi.js';
import { adalahHasilTidakPasti, teksServerAman } from '../../../utils/hasilTidakPasti.js';

export const JEDA_MS = 15_000;
/** Kirim terakhir per (akun, kelas): { waktu, tersinkron }, bertahan walau tab ditutup lalu dibuka lagi. */
const terakhir = new Map();
/** Permintaan yang sedang berjalan per (akun, kelas). Tab lain menunggu jawaban yang sama. */
const berjalan = new Map();
daftarkanPendengarGenerasi(() => { terakhir.clear(); berjalan.clear(); });

/** Sisa jeda dalam detik; 0 berarti boleh mengirim. */
export function sisaJeda(kunci, sekarang = Date.now()) {
  const sisa = (terakhir.get(kunci)?.waktu ?? -Infinity) + JEDA_MS - sekarang;
  return sisa > 0 ? Math.ceil(sisa / 1000) : 0;
}

export const sedangDisegarkan = (kunci) => berjalan.has(kunci);
/** true bila kiriman terakhir berhasil menyalin. Jawaban "dilewati" dari server bukan bukti: kirimannya bisa masih berjalan. */
export const sudahTersinkron = (kunci) => terakhir.get(kunci)?.tersinkron === true;

/**
 * Kirim satu penyegaran bila jedanya sudah lewat. Selama masih berjalan, pemanggil lain menerima janji yang sama, jadi
 * tidak ada yang menganggapnya selesai. Permintaan yang gagal tidak memakan jeda (sama dengan server).
 */
export function segarkanSekali({ kunci, kirim, sekarang = Date.now }) {
  const sedang = berjalan.get(kunci);
  if (sedang) return sedang;
  const sisa = sisaJeda(kunci, sekarang());
  if (sisa > 0) return Promise.resolve({ dilewati: true, coba_lagi_detik: sisa });
  const catat = { waktu: sekarang(), tersinkron: false };
  terakhir.set(kunci, catat);
  const jalankan = async () => {
    try {
      const jawaban = await kirim();
      const detik = Number(jawaban?.coba_lagi_detik);
      if (jawaban?.dilewati !== true) catat.tersinkron = true;
      else if (detik > 0) catat.waktu = sekarang() - JEDA_MS + Math.min(detik * 1000, JEDA_MS);
      return jawaban;
    } catch (error) {
      if (terakhir.get(kunci) === catat) terakhir.delete(kunci);
      throw error;
    }
  };
  const janji = jalankan().finally(() => { if (berjalan.get(kunci) === janji) berjalan.delete(kunci); });
  berjalan.set(kunci, janji);
  return janji;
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
