import axiosInstance from 'src/utils/axiosInstance';
import { buatBlobAman } from 'src/utils/berkas';
import { picuUnduhBlob } from 'src/utils/unduhBerkas';
import { pesanGalat } from './perangkatAjarConfig';
import { JEDA_CABUT_UNDUH_MS, namaDariContentDisposition, pastikanPdf } from './berkasPdf';

// File perangkat ajar dilindungi token, jadi tidak bisa dibuka lewat <a href> biasa.
// Ambil sebagai blob lewat axiosInstance (header Authorization ikut), lalu buat object URL.

export const ambilFileBlob = async (url) => {
  const res = await axiosInstance.get(url, { responseType: 'blob' });
  return { blob: res.data, namaFile: namaDariContentDisposition(res.headers?.['content-disposition']) };
};

/**
 * Berkas untuk penampil: hanya PDF sungguhan (tipe dan tanda `%PDF-`). Selain itu melempar galat berkode `BUKAN_PDF`
 * dan tidak ada yang dipasang ke iframe.
 */
export const ambilPdfUntukPratinjau = async (url) => {
  const { blob, namaFile } = await ambilFileBlob(url);
  return { blob: await pastikanPdf(blob), namaFile };
};

/**
 * Mengunduh berkas: nama dari header disanitasi, tipe di luar daftar putih dipaksa `application/octet-stream`, dan
 * Object URL dicabut tertunda (bukan seketika) lewat `picuUnduhBlob`. `opsi` diteruskan untuk pengujian (doc, urlApi, jadwalkan).
 */
export const unduhFile = async (url, namaCadangan = 'perangkat-ajar.pdf', opsi = {}) => {
  const { blob, namaFile } = await ambilFileBlob(url);
  const aman = buatBlobAman(blob, blob?.type);
  picuUnduhBlob(aman, namaFile || namaCadangan, { jedaCabutMs: JEDA_CABUT_UNDUH_MS, ...opsi });
};

/**
 * Pesan galat untuk request `responseType: 'blob'`. Server tetap mengirim JSON `{ msg }`, tetapi
 * axios menyerahkannya sebagai Blob, jadi harus dibaca dulu sebelum `msg` bisa ditampilkan.
 */
export const pesanGalatFile = async (error, fallback) => {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      return JSON.parse(await data.text())?.msg || fallback;
    } catch {
      return fallback;
    }
  }
  return pesanGalat(error, fallback);
};
