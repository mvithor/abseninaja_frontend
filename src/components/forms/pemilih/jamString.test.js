import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { jamUntukInduk, selaraskanJam } from './useJamString.js';
import { hmKeTanggal } from './formatPemilih.js';

describe('jamUntukInduk: induk hanya melihat HH.mm', () => {
  it('Date sah menjadi HH.mm; kosong dan tidak sah menjadi string kosong', () => {
    assert.equal(jamUntukInduk(new Date(2026, 0, 5, 7, 5)), '07.05');
    assert.equal(jamUntukInduk(null), '');
    assert.equal(jamUntukInduk(new Date('x')), '');
  });
});

describe('selaraskanJam', () => {
  it('ketikan tidak sah dipertahankan untuk pemilih selama induk kosong', () => {
    const takSah = new Date('x');
    assert.deepEqual(selaraskanJam(takSah, ''), { selaras: true, jam: takSah });
  });

  it('nilai dari luar mengganti nilai lokal; nilai sama mempertahankan referensi', () => {
    assert.equal(jamUntukInduk(selaraskanJam(null, '11.00').jam), '11.00');
    const lokal = hmKeTanggal('11.00');
    assert.equal(selaraskanJam(lokal, '11.00').jam, lokal);
    assert.equal(selaraskanJam(lokal, '').jam, null);
  });
});
