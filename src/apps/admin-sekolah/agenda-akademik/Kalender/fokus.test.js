import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { pemicuYangDicatat, pulihkanFokus } from './fokus.js';

const elemen = ({ tag = 'DIV', dalamDialog = false, terpasang = true } = {}) => {
  const catatan = { fokus: 0 };
  return {
    tagName: tag,
    isConnected: terpasang,
    focus: () => { catatan.fokus += 1; },
    closest: (pemilih) => (dalamDialog && pemilih === '[role="dialog"]' ? {} : null),
    catatan,
  };
};

describe('pemicu fokus', () => {
  it('mencatat elemen biasa; menolak body, elemen dalam dialog, dan nilai kosong', () => {
    const biasa = elemen();
    assert.equal(pemicuYangDicatat(biasa), biasa);
    assert.equal(pemicuYangDicatat(elemen({ tag: 'BODY' })), null);
    assert.equal(pemicuYangDicatat(elemen({ dalamDialog: true })), null);
    assert.equal(pemicuYangDicatat(null), null);
    assert.equal(pemicuYangDicatat({}), null);
  });

  it('memulihkan fokus hanya bila elemen masih terpasang', () => {
    const hidup = elemen();
    assert.equal(pulihkanFokus(hidup), true);
    assert.equal(hidup.catatan.fokus, 1);
    const lepas = elemen({ terpasang: false });
    assert.equal(pulihkanFokus(lepas), false);
    assert.equal(lepas.catatan.fokus, 0);
    assert.equal(pulihkanFokus(null), false);
  });
});
