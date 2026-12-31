import {
  deteksiJenisBerkasUnggah,
  validasiSatuBerkasUnggah,
} from '../../../../utils/galatUnggah.js';

export const BATAS_IMPOR_EXCEL_BYTE = 5 * 1024 * 1024; // 5 MiB (selaras uploadExcel)
export const BATAS_IMPOR_ALUMNI_BYTE = 10 * 1024 * 1024; // 10 MiB (selaras batas server alumni)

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
 * Validasi berkas Excel untuk impor alumni hingga 10 MiB sesuai batas server alumni.
 */
export function validasiBerkasImporAlumni(berkas) {
  if (!berkas) {
    return { valid: true, galat: [], pesan: null, totalByte: 0 };
  }

  const nama =
    typeof berkas?.name === 'string' && berkas.name.trim()
      ? berkas.name.trim()
      : 'Berkas #1';
  const info = deteksiJenisBerkasUnggah(berkas, {
    formatDiizinkan: FORMAT_IMPOR_EXCEL,
  });
  const galat = [];

  if (!info || !FORMAT_IMPOR_EXCEL.includes(info.format)) {
    galat.push({
      indeks: 0,
      nama,
      kode: 'TIPE_TIDAK_DIDUKUNG',
      pesan: `Format berkas "${nama}" tidak didukung.`,
    });
  }

  const ukuran = berkas?.size;
  if (typeof ukuran !== 'number' || !Number.isFinite(ukuran) || ukuran < 0) {
    galat.push({
      indeks: 0,
      nama,
      kode: 'UKURAN_TIDAK_VALID',
      pesan: `Ukuran berkas "${nama}" tidak dapat dibaca.`,
    });
    return {
      valid: false,
      galat,
      pesan: galat[0].pesan,
      totalByte: 0,
    };
  }

  if (ukuran > BATAS_IMPOR_ALUMNI_BYTE) {
    galat.push({
      indeks: 0,
      nama,
      kode: 'UKURAN_MELEBIHI_BATAS',
      pesan: `Ukuran "${nama}" melebihi batas maksimal 10 MiB.`,
    });
  }

  return {
    valid: galat.length === 0,
    galat,
    pesan: galat[0]?.pesan ?? null,
    totalByte: ukuran,
  };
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
