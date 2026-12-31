import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_IMPOR_ALUMNI_BYTE,
  BATAS_IMPOR_EXCEL_BYTE,
  BATAS_LOGO_EKSKUL_BYTE,
  validasiBerkasImporAlumni,
  validasiBerkasImporExcel,
  validasiBerkasLogoEkskul,
} from './imporExcelHelper.js';

describe('validasiBerkasImporExcel dan validasiBerkasImporAlumni', () => {
  it('menerima .xlsx dan .xls hingga 5 MiB untuk impor standar dan menolak di atas 5 MiB', () => {
    assert.equal(BATAS_IMPOR_EXCEL_BYTE, 5 * 1024 * 1024);

    assert.equal(
      validasiBerkasImporExcel({
        name: 'siswa.xlsx',
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: BATAS_IMPOR_EXCEL_BYTE,
      }).valid,
      true
    );
    assert.equal(
      validasiBerkasImporExcel({
        name: 'siswa.xls',
        type: 'application/vnd.ms-excel',
        size: 1024,
      }).valid,
      true
    );

    const lebih = validasiBerkasImporExcel({
      name: 'siswa.xlsx',
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: BATAS_IMPOR_EXCEL_BYTE + 1,
    });
    assert.equal(lebih.valid, false);
    assert.equal(lebih.galat[0].kode, 'UKURAN_MELEBIHI_BATAS');
  });

  it('menerima .xlsx/.xls hingga 10 MiB untuk impor alumni dan menolak di atas 10 MiB atau non-Excel (L3)', () => {
    assert.equal(BATAS_IMPOR_ALUMNI_BYTE, 10 * 1024 * 1024);

    assert.equal(
      validasiBerkasImporAlumni({
        name: 'alumni-98.xlsx',
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: 9_961_472 + 200_000,
      }).valid,
      true
    );

    assert.equal(
      validasiBerkasImporAlumni({
        name: 'alumni.xlsx',
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        size: BATAS_IMPOR_ALUMNI_BYTE,
      }).valid,
      true
    );

    const lewat = validasiBerkasImporAlumni({
      name: 'alumni.xlsx',
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: BATAS_IMPOR_ALUMNI_BYTE + 1,
    });
    assert.equal(lewat.valid, false);
    assert.equal(lewat.galat[0].kode, 'UKURAN_MELEBIHI_BATAS');
    assert.match(lewat.pesan, /10 MiB/);

    const pdf = validasiBerkasImporAlumni({
      name: 'alumni.pdf',
      type: 'application/pdf',
      size: 1024,
    });
    assert.equal(pdf.valid, false);
  });
});

describe('validasiBerkasLogoEkskul', () => {
  it('mempertahankan batas 1 MiB dan menerima gambar termasuk HEIC', () => {
    assert.equal(BATAS_LOGO_EKSKUL_BYTE, 1 * 1024 * 1024);

    assert.equal(
      validasiBerkasLogoEkskul({ name: 'logo.png', type: 'image/png', size: BATAS_LOGO_EKSKUL_BYTE }).valid,
      true
    );
    assert.equal(
      validasiBerkasLogoEkskul({ name: 'logo.heic', type: '', size: 500_000 }).valid,
      true
    );

    const lebih = validasiBerkasLogoEkskul({
      name: 'logo.png',
      type: 'image/png',
      size: BATAS_LOGO_EKSKUL_BYTE + 1,
    });
    assert.equal(lebih.valid, false);
    assert.equal(lebih.galat[0].kode, 'UKURAN_MELEBIHI_BATAS');

    const pdf = validasiBerkasLogoEkskul({
      name: 'logo.pdf',
      type: 'application/pdf',
      size: 1024,
    });
    assert.equal(pdf.valid, false);
  });
});
