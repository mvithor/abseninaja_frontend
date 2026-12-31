import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bacaPerangkatSaya } from './perangkatSaya.js';

describe('bacaPerangkatSaya', () => {
  it('kemampuan lampiran_word menyalakan fitur Word', () => {
    const hasil = bacaPerangkatSaya({ data: [{ id: 1 }], kemampuan: ['lampiran_word', 'nilai_baru'] });
    assert.deepEqual(hasil, { penugasan: [{ id: 1 }], lampiranWord: true, finalisasi: false });
  });

  it('backend lama tanpa kemampuan: tanpa fitur Word', () => {
    assert.deepEqual(bacaPerangkatSaya({ data: [{ id: 1 }] }), { penugasan: [{ id: 1 }], lampiranWord: false, finalisasi: false });
  });

  it('bentuk tidak dikenal dibaca sebagai daftar kosong tanpa fitur Word', () => {
    for (const badan of [undefined, null, {}, { data: {}, kemampuan: 'lampiran_word' }]) {
      assert.deepEqual(bacaPerangkatSaya(badan), { penugasan: [], lampiranWord: false, finalisasi: false });
    }
  });
});
