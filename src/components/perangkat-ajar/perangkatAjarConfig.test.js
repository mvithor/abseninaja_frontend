import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PDF_SIZE,
  MAX_PDF_SIZE_LABEL,
  validasiFilePdf,
} from './perangkatAjarConfig.js';

describe('perangkatAjarConfig validasiFilePdf', () => {
  it('menyelaraskan batas PDF klien dengan batas server 9,5 MiB (9.961.472 byte)', () => {
    assert.equal(MAX_PDF_SIZE, 9_961_472);
    assert.equal(MAX_PDF_SIZE_LABEL, '9,5 MiB');

    assert.equal(
      validasiFilePdf({ name: 'modul.pdf', type: 'application/pdf', size: 9_961_472 }),
      ''
    );

    const lewatBatas = validasiFilePdf({
      name: 'modul.pdf',
      type: 'application/pdf',
      size: 9_961_473,
    });
    assert.notEqual(lewatBatas, '');
    assert.match(lewatBatas, /9,5 MiB/);

    const sepuluhMib = validasiFilePdf({
      name: 'modul.pdf',
      type: 'application/pdf',
      size: 10 * 1024 * 1024,
    });
    assert.notEqual(sepuluhMib, '');
  });

  it('menolak berkas non-PDF atau MIME palsu', () => {
    assert.notEqual(validasiFilePdf(null), '');
    assert.notEqual(validasiFilePdf({ name: 'modul.docx', type: 'application/pdf', size: 1024 }), '');
    assert.notEqual(validasiFilePdf({ name: 'modul.pdf', type: 'text/html', size: 1024 }), '');
  });
});
