// Pemuat pustaka PDF: pemetaan galat dan percobaan ulang. `import()` sungguhan diganti fungsi tiruan lewat `buatPemuatPdf`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN_GAGAL_BUAT_PDF, PESAN_GAGAL_MUAT_PDF, buatPemuatPdf, galatBuatPdf, galatMuatPdf,
} from './pustakaPdf.js';

const galatChunk = () => new TypeError('Failed to fetch dynamically imported module: https://x.test/assets/jspdf-abc.js');

describe('pemetaan galat ekspor PDF', () => {
  it('pesan gagal muat dan gagal buat berbeda dan memakai teks yang disepakati', () => {
    assert.equal(PESAN_GAGAL_MUAT_PDF, 'Pustaka PDF gagal dimuat. Periksa koneksi lalu coba lagi.');
    assert.notEqual(PESAN_GAGAL_MUAT_PDF, PESAN_GAGAL_BUAT_PDF);
    assert.match(PESAN_GAGAL_BUAT_PDF, /Dokumen PDF gagal dibuat/);
  });

  it('galat potongan bundel (ChunkLoadError atau gagal memuat modul dinamis) menawarkan muat ulang halaman', () => {
    assert.deepEqual(galatMuatPdf(galatChunk()), { tahap: 'muat', pesan: PESAN_GAGAL_MUAT_PDF, tawarkanMuatUlang: true });
    assert.equal(galatMuatPdf(Object.assign(new Error('x'), { name: 'ChunkLoadError' })).tawarkanMuatUlang, true);
    assert.equal(galatMuatPdf(new TypeError('Importing a module script failed.')).tawarkanMuatUlang, true);
  });

  it('galat muat lain tidak menawarkan muat ulang; galat membuat dokumen tidak pernah menawarkannya', () => {
    assert.equal(galatMuatPdf(new Error('lain')).tawarkanMuatUlang, false);
    assert.equal(galatMuatPdf(undefined).tawarkanMuatUlang, false);
    assert.deepEqual(galatBuatPdf(), { tahap: 'buat', pesan: PESAN_GAGAL_BUAT_PDF, tawarkanMuatUlang: false });
  });
});

describe('buatPemuatPdf', () => {
  const pabrik = (urutan) => {
    let n = 0;
    const panggilan = { jsPdf: 0, autoTable: 0 };
    const impor = {
      jsPdf: () => { panggilan.jsPdf += 1; return urutan[n]?.jsPdf?.() ?? Promise.resolve({ jsPDF: class JsPdf {} }); },
      autoTable: () => { panggilan.autoTable += 1; return urutan[n]?.autoTable?.() ?? Promise.resolve({ default: function autoTable() {} }); },
    };
    return { impor, panggilan, lanjut: () => { n += 1; } };
  };

  it('berhasil sekali: hasil dibagi, impor tidak diulang', async () => {
    const { impor, panggilan } = pabrik([]);
    const muat = buatPemuatPdf(impor);
    const [a, b] = await Promise.all([muat(), muat()]);
    assert.equal(a, b);
    assert.equal(typeof a.jsPDF, 'function');
    assert.equal(typeof a.autoTable, 'function');
    await muat();
    assert.deepEqual(panggilan, { jsPdf: 1, autoTable: 1 });
  });

  it('gagal: Promise tersimpan dikosongkan, percobaan berikutnya mengimpor ulang dan bisa berhasil', async () => {
    const { impor, panggilan, lanjut } = pabrik([{ jsPdf: () => Promise.reject(galatChunk()) }]);
    const muat = buatPemuatPdf(impor);
    await assert.rejects(muat(), /Failed to fetch dynamically imported module/);
    lanjut();
    const hasil = await muat();
    assert.equal(typeof hasil.jsPDF, 'function');
    assert.equal(panggilan.jsPdf, 2, 'impor diulang sesudah gagal');
  });

  it('gagal berturut-turut tidak menyimpan galat lama', async () => {
    const { impor, panggilan } = pabrik([{ autoTable: () => Promise.reject(new Error('putus')) }]);
    const muat = buatPemuatPdf(impor);
    await assert.rejects(muat(), /putus/);
    await assert.rejects(muat(), /putus/);
    assert.equal(panggilan.autoTable, 2);
  });

  it('galat dari satu percobaan lama tidak mengosongkan janji percobaan yang lebih baru', async () => {
    let tolakLama;
    const urutan = [{ jsPdf: () => new Promise((_, tolak) => { tolakLama = tolak; }) }];
    const { impor, lanjut } = pabrik(urutan);
    const muat = buatPemuatPdf(impor);
    const lama = muat();
    lama.catch(() => {});
    tolakLama(new Error('lama'));
    await assert.rejects(lama, /lama/);
    lanjut();
    const baru = muat();
    assert.equal(muat(), baru, 'janji baru dibagi');
    await baru;
  });
});
