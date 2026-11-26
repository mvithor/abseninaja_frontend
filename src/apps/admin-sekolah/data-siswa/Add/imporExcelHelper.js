import {
  BATAS_DOKUMEN_BYTE,
  validasiSatuBerkasUnggah,
} from '../../../../utils/galatUnggah.js';

export const BATAS_IMPOR_EXCEL_BYTE = 5 * 1024 * 1024; // 5 MiB (selaras uploadExcel)
// validasiBerkasUnggah menjepit dokumen paling tinggi 9,5 MiB (<= batas server alumni 10 MiB).
export const BATAS_IMPOR_ALUMNI_BYTE = BATAS_DOKUMEN_BYTE;

export const BATAS_LOGO_EKSKUL_BYTE = 1 * 1024 * 1024; // 1 MiB (mempertahankan batas klien ekskul)

export const FORMAT_IMPOR_EXCEL = Object.freeze(['xlsx', 'xls']);
export const FORMAT_LOGO_EKSKUL = Object.freeze(['jpeg', 'png', 'webp', 'heic']);

/**
 * Validasi berkas Excel untuk impor siswa, wali siswa, guru, atau staf (maks 5 MiB).
 */
export function validasiBerkasImporExcel(berkas, batasByte = BATAS_IMPOR_EXCEL_BYTE) {
  return validasiSatuBerkasUnggah(berkas, {
    formatDiizinkan: FORMAT_IMPOR_EXCEL,
    batasDokumenByte: batasByte,
  });
}

/**
 * Validasi berkas Excel untuk impor alumni (maks 9,5 MiB sesuai batas dokumen kontrak).
 */
export function validasiBerkasImporAlumni(berkas) {
  return validasiBerkasImporExcel(berkas, BATAS_IMPOR_ALUMNI_BYTE);
}

/**
 * Validasi logo ekstrakurikuler dengan mempertahankan batas 1 MiB.
 */
export function validasiBerkasLogoEkskul(berkas) {
  return validasiSatuBerkasUnggah(berkas, {
    kategoriDiizinkan: ['gambar'],
    formatDiizinkan: FORMAT_LOGO_EKSKUL,
    batasGambarByte: BATAS_LOGO_EKSKUL_BYTE,
  });
}
