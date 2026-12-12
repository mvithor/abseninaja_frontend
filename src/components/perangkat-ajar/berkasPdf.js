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

/** Memecah header menjadi pasangan nama=nilai; titik koma di dalam tanda kutip tidak memisahkan, `\"` dan `\\` di dalamnya dibuka. */
const uraiParameter = (header) => {
  const hasil = [];
  let nama = '';
  let nilai = '';
  let bagian = 'nama';
  let dalamKutip = false;
  const tutup = () => {
    const kunci = nama.trim().toLowerCase();
    if (kunci !== '' && bagian === 'nilai') hasil.push([kunci, nilai.trim()]);
    nama = '';
    nilai = '';
    bagian = 'nama';
  };
  for (let i = 0; i < header.length; i += 1) {
    const huruf = header[i];
    if (dalamKutip) {
      if (huruf === '\\' && i + 1 < header.length) { i += 1; nilai += header[i]; } else if (huruf === '"') dalamKutip = false;
      else nilai += huruf;
    } else if (huruf === '"' && bagian === 'nilai') dalamKutip = true;
    else if (huruf === ';') tutup();
    else if (huruf === '=' && bagian === 'nama') bagian = 'nilai';
    else if (bagian === 'nama') nama += huruf;
    else nilai += huruf;
  }
  tutup();
  return hasil;
};

/**
 * Nama berkas dari header Content-Disposition, sudah disanitasi (tanpa jalur, karakter kendali, atau `..`). `null` bila
 * header tidak memuat nama yang dapat dipakai; pemanggil lalu memakai nama cadangan. Parameter berpetik dibaca utuh (titik
 * koma di dalam tanda kutip tetap bagian nama). `filename*` (RFC 5987) diutamakan atas `filename`; keduanya disanitasi dengan
 * aturan yang sama (`bersihkanNamaBerkas`). Pengodean persen yang rusak tidak melempar.
 */
export const namaDariContentDisposition = (header) => {
  if (typeof header !== 'string' || header === '') return null;
  const parameter = uraiParameter(header);
  const nilaiDari = (kunci) => parameter.find(([k]) => k === kunci)?.[1];
  let mentah = null;
  const bertanda = nilaiDari('filename*');
  if (typeof bertanda === 'string') {
    // charset'bahasa'nilai-berkode-persen; hanya bagian sesudah tanda kutip kedua yang berisi nama.
    const tanpaAwalan = bertanda.replace(/^[^']*'[^']*'/, '');
    try {
      mentah = decodeURIComponent(tanpaAwalan);
    } catch {
      mentah = tanpaAwalan;
    }
  }
  if (mentah === null || mentah.trim() === '') mentah = nilaiDari('filename') ?? null;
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
