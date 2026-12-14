import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ringkasHari } from './aturanStrip.js';

describe('kepatuhan satu hari', () => {
  it('belum lengkap dulu, isian terisi dari yang wajib; tanpa angka bukan "belum lengkap"', () => {
    const h = ringkasHari([
      { nama: 'Ani', slot: 2, absensi: 2, jurnal: 2 }, { nama: 'Budi', slot: 3, absensi: 1, jurnal: 3 }, { nama: 'Cici', slot: null, absensi: null, jurnal: null },
    ]);
    assert.deepEqual(h.baris.map((b) => [b.nama, b.lengkap]), [['Budi', false], ['Ani', true], ['Cici', null]]);
    assert.deepEqual([h.terisi, h.wajib, h.persen, h.belumLengkap, h.baris[0].persenAbsensi], [8, 10, 80, 1, 33]);
    assert.equal(ringkasHari([]).persen, null);
  });
});
