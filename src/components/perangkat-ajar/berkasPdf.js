// Aturan murni berkas perangkat ajar: penampil hanya menerima PDF sungguhan, nama berkas dari Content-Disposition
// disanitasi, dan Object URL unduhan dicabut tertunda. Tanpa impor store atau axios, agar dapat diuji di `node:test`.
import { bersihkanNamaBerkas, normalisasiTipeMime } from '../../utils/berkas.js';

export const KODE_BUKAN_PDF = 'BUKAN_PDF';
export const PESAN_BUKAN_PDF = 'Berkas ini bukan PDF yang valid sehingga tidak dapat dipratinjau. '
  + 'Unduh berkas untuk membukanya di aplikasi lain.';

/** Object URL unduhan dicabut sesudah jeda ini, bukan seketika: peramban dapat belum selesai membaca blob saat klik kembali. */
export const JEDA_CABUT_UNDUH_MS = 30_000;

const TANDA_PDF = '%PDF-';
const PENANDA_KOSONG = '\u0000kosong';

/** Galat berkode untuk berkas yang bukan PDF; `kode` dibaca pemanggil, `message` siap tampil. */
export const galatBukanPdf = () => Object.assign(new Error(PESAN_BUKAN_PDF), { kode: KODE_BUKAN_PDF });

/**
 * Nama berkas dari header Content-Disposition, sudah disanitasi (tanpa jalur, karakter kendali, atau `..`). `null` bila
 * header tidak memuat nama yang dapat dipakai; pemanggil lalu memakai nama cadangan. Pengodean persen yang rusak tidak melempar.
 */
export const namaDariContentDisposition = (header) => {
  if (typeof header !== 'string' || header === '') return null;
  let mentah = null;
  const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(header);
  if (utf8) {
    try {
      mentah = decodeURIComponent(utf8[1].trim());
    } catch {
      mentah = utf8[1].trim();
    }
  } else {
    const biasa = /filename="?([^";]+)"?/i.exec(header);
    mentah = biasa ? biasa[1] : null;
  }
  if (mentah === null) return null;
  const bersih = bersihkanNamaBerkas(mentah, PENANDA_KOSONG);
  return bersih === PENANDA_KOSONG ? null : bersih;
};

/**
 * Memastikan `blob` PDF sungguhan: tipe `application/pdf` DAN lima byte pertama `%PDF-`. Mengembalikan Blob baru dengan
 * tipe dikunci `application/pdf`; selain itu melempar `galatBukanPdf()` (halaman galat HTML dari proksi, JSON, dan lain-lain
 * tidak boleh dipasang ke iframe asal aplikasi).
 */
export async function pastikanPdf(blob) {
  if (typeof Blob === 'undefined' || !(blob instanceof Blob)) throw galatBukanPdf();
  if (normalisasiTipeMime(blob.type) !== 'application/pdf') throw galatBukanPdf();
  const kepala = new Uint8Array(await blob.slice(0, TANDA_PDF.length).arrayBuffer());
  const sama = kepala.length === TANDA_PDF.length && [...TANDA_PDF].every((huruf, i) => kepala[i] === huruf.charCodeAt(0));
  if (!sama) throw galatBukanPdf();
  return new Blob([blob], { type: 'application/pdf' });
}
