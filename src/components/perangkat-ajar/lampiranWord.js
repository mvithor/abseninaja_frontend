// Aturan lampiran Word Perangkat Ajar (operasional.MD 28.3). Murni; teks untuk guru ada di sini agar teruji.

import { validasiSatuBerkasUnggah } from '../../utils/galatUnggah.js';
import {
  MAX_PDF_SIZE, STATUS_CONFIG, STATUS_PERANGKAT, validasiFilePdf,
} from './perangkatAjarConfig.js';

export const TERIMA_WORD = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const PESAN_BUKAN_DOCX = 'Berkas Word harus berformat .docx';

/** Pesan galat Word, atau string kosong bila valid. Isi berkas tetap diperiksa server. */
export const validasiFileWord = (file) => {
  if (!file) return 'Pilih berkas Word (.docx) terlebih dahulu';
  if (!/\.docx$/i.test(file.name || '')) return PESAN_BUKAN_DOCX;
  if (file.size === 0) return 'Berkas Word kosong (0 byte). Pilih berkas lain.';
  const hasil = validasiSatuBerkasUnggah(file, { formatDiizinkan: ['docx'], batasDokumenByte: MAX_PDF_SIZE });
  if (hasil.valid) return '';
  return hasil.galat[0].kode === 'TIPE_TIDAK_DIDUKUNG' ? PESAN_BUKAN_DOCX : hasil.pesan;
};

/** Slot PDF pada backend yang menerima Word: guru yang memilih Word diarahkan membuat PDF-nya. */
export const validasiPdfBersamaWord = (file) => {
  if (/\.docx?$/i.test(file?.name || '')) {
    return 'PDF wajib. Buka dokumen Word, pilih "Simpan sebagai PDF", lalu pilih PDF hasilnya di sini.';
  }
  return validasiFilePdf(file);
};

const PENJELASAN = Object.freeze({
  kktp: 'Sertakan PDF dan Word. PDF adalah dokumen resmi untuk Waka Kurikulum; Word dipakai untuk membaca bab, TP, '
    + 'semester, dan ambang.',
  atp: 'Word (.docx) disarankan disertakan bersama PDF. PDF adalah dokumen resmi untuk Waka Kurikulum.',
});
const PENJELASAN_LAIN = 'Word (.docx) boleh disertakan bersama PDF. PDF adalah dokumen resmi untuk Waka Kurikulum.';

/** `revisiBerWord`: versi yang diminta direvisi sudah punya Word; versi baru tidak mewarisinya. */
export const petunjukWord = ({ kode, adaWord = false, revisiBerWord = false }) => {
  const peringatan = [];
  if (!adaWord) {
    if (revisiBerWord) peringatan.push('Word versi sebelumnya tidak ikut ke versi baru. Sertakan lagi Word-nya.');
    if (kode === 'kktp') {
      peringatan.push('Tanpa Word, bab, TP, semester, dan ambang tidak dapat dibaca. PDF tetap dapat diunggah agar '
        + 'tenggat terpenuhi, lalu Word dilampirkan kemudian.');
    }
  }
  return { penjelasan: PENJELASAN[kode] || PENJELASAN_LAIN, peringatan: peringatan.join(' ') };
};

// Batas total badan satu permintaan (10 MiB) mencakup pembungkus multipart dan bidang teks, jadi sebagian ruang
// disisakan. Terlalu hati-hati hanya berakibat dikirim dua langkah.
const BATAS_BADAN_BYTE = 10 * 1024 * 1024;
const CADANGAN_FORMULIR_BYTE = 8 * 1024;

/** PDF dan Word tidak muat dalam satu permintaan: PDF dulu, lalu Word dilampirkan pada versi hasil unggah. */
export const perluDuaLangkah = (pdf, word) =>
  Boolean(pdf && word) && pdf.size + word.size > BATAS_BADAN_BYTE - CADANGAN_FORMULIR_BYTE;

/** Jawaban 200 `tidak_berubah`: tidak ada versi baru, jadi status yang disebut hanya yang dikirim server. */
export const jelaskanTidakBerubah = (badan, { denganWord = true } = {}) => {
  const pesan = `${(badan?.msg || 'Berkas sudah tersimpan, tidak ada yang berubah').replace(/\.$/, '')}.`;
  const status = badan?.data?.status;
  if (status === STATUS_PERANGKAT.PERLU_REVISI) {
    const yangDiubah = denganWord ? 'salah satu berkas (PDF atau Word)' : 'berkas PDF';
    return { severity: 'warning', pesan: `${pesan} Status tetap Perlu Revisi. Ubah ${yangDiubah}, lalu unggah lagi.` };
  }
  const label = STATUS_CONFIG[status]?.label;
  return { severity: 'info', pesan: label ? `${pesan} Status dokumen: ${label}.` : pesan };
};

const STATUS_BOLEH_LAMPIRAN = new Set([
  STATUS_PERANGKAT.MENUNGGU_VALIDASI, STATUS_PERANGKAT.DISETUJUI, STATUS_PERANGKAT.PERLU_REVISI,
]);

/**
 * Hanya lampiran Word PERTAMA pada versi yang sudah ber-PDF. Word yang sudah ada terkunci: gantinya hanya bersama PDF
 * baru sesudah permintaan revisi (keputusan pemilik).
 */
export const bolehLampirkanWord = (dokumen, { lampiranWord, bacaSaja = false }) => Boolean(
  lampiranWord && !bacaSaja && dokumen?.id && dokumen.versi_terakhir && !dokumen.sumber_word
    && STATUS_BOLEH_LAMPIRAN.has(dokumen.status),
);
