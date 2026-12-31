// Unduh ZIP perangkat ajar pada Arsip guru (kontrak K10, "ZIP Arsip guru"). Aturan murni, tanpa impor store atau env.
// Hanya dokumen perangkat ajar yang sudah terkirim yang masuk ZIP: rekap PDF tidak, dan satu id yang belum terkirim
// membuat server menolak seluruh permintaan.
import { teksServerAman } from '../../../utils/hasilTidakPasti.js';
import { formatTersedia, pesanGalatUnduhPerangkat, URL_ARSIP_PERANGKAT } from './arsipPerangkat.js';
import { galatUnduhArsip, namaDariDisposition } from './arsipRekap.js';

export const URL_ZIP = `${URL_ARSIP_PERANGKAT}/zip`;
export const BATAS_DOKUMEN_ZIP = 200;
export const NAMA_ZIP = 'perangkat-ajar-saya.zip';
// Aliran sampai 500 MB: batas bawaan unduhan satu berkas (2 menit) terlalu pendek.
export const BATAS_WAKTU_ZIP_MS = 600_000;

export const namaDariHeaderZip = (headers) => namaDariDisposition(headers, /\.zip$/i);

const terkirim = (paket) => paket.dokumen.filter((d) => formatTersedia(d).some((f) => f.kunci === 'pdf'));

export const idZip = (paket) => terkirim(paket).map((d) => d.dokumen_id);

/** Perkiraan ukuran isi ZIP satu paket dalam byte (PDF dan Word bila ada). */
export const ukuranZip = (paket) => terkirim(paket)
  .reduce((jumlah, d) => jumlah + (d.pdf?.ukuran ?? 0) + (d.word?.ukuran ?? 0), 0);

/** @returns {{ pesan: string, jedaDetik: number, belumAda: boolean }} */
export function pesanGalatZip(info, headers) {
  const { status, kode } = info;
  const hasil = (pesan, lain = {}) => ({ pesan, jedaDetik: 0, belumAda: false, ...lain });
  if (status === 404) {
    // 404 tanpa kode kontrak = rute belum terpasang pada server yang dipakai.
    return kode === 'TIDAK_DITEMUKAN'
      ? hasil('Ada dokumen yang tidak ditemukan. Muat ulang daftar arsip lalu coba lagi.')
      : hasil('Unduh ZIP belum tersedia di server yang sedang dipakai.', { belumAda: true });
  }
  if (status === 422) return hasil('Pilihan dokumen tidak dapat diproses. Muat ulang daftar arsip lalu coba lagi.');
  if (status === 409 && kode === 'ARSIP_TERLALU_BESAR') {
    return hasil('Ukuran berkas terpilih lebih dari 500 MB. Kurangi pilihan lalu coba lagi.');
  }
  if (status === 429 || (status === 503 && kode === 'ARSIP_SIBUK')) {
    return hasil('', galatUnduhArsip(info, headers));
  }
  return hasil(status === null ? teksServerAman(info.pesan) || 'Berkas gagal diunduh. Coba lagi.' : pesanGalatUnduhPerangkat(info));
}
