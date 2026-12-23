import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  KUNCI_TAMPILAN, PILIHAN_TAMPILAN, TAMPILAN_TERSEDIA, bacaTampilan, penyimpanLokal, simpanTampilan, terimaTampilan,
} from './tampilan.js';

const penyimpanTiruan = (isi = {}) => ({
  isi,
  getItem(kunci) { return kunci in isi ? isi[kunci] : null; },
  setItem(kunci, nilai) { isi[kunci] = nilai; },
});
const penyimpanRusak = {
  getItem() { throw new Error('SecurityError'); },
  setItem() { throw new Error('QuotaExceededError'); },
};

describe('tampilan tersimpan', () => {
  it('tanpa nilai tersimpan memakai Bulan', () => {
    assert.equal(bacaTampilan(penyimpanTiruan()), 'bulan');
  });

  it('mengingat Tabel dan Bulan', () => {
    const p = penyimpanTiruan();
    assert.equal(simpanTampilan('tabel', p), true);
    assert.equal(p.isi[KUNCI_TAMPILAN], 'tabel');
    assert.equal(bacaTampilan(p), 'tabel');
    simpanTampilan('bulan', p);
    assert.equal(bacaTampilan(p), 'bulan');
  });

  it('mengingat Tahun', () => {
    const p = penyimpanTiruan();
    assert.equal(simpanTampilan('tahun', p), true);
    assert.equal(p.isi[KUNCI_TAMPILAN], 'tahun');
    assert.equal(bacaTampilan(p), 'tahun');
  });

  it('nilai asing diabaikan saat dibaca dan tidak ditulis', () => {
    assert.equal(bacaTampilan(penyimpanTiruan({ [KUNCI_TAMPILAN]: '<script>' })), 'bulan');
    assert.equal(bacaTampilan(penyimpanTiruan({ [KUNCI_TAMPILAN]: 'minggu' })), 'bulan');
    assert.equal(bacaTampilan(penyimpanTiruan({ [KUNCI_TAMPILAN]: '' })), 'bulan');
    const p = penyimpanTiruan();
    assert.equal(simpanTampilan('minggu', p), false);
    assert.deepEqual(p.isi, {});
  });

  it('penyimpanan yang melempar galat tidak menjatuhkan halaman', () => {
    assert.equal(bacaTampilan(penyimpanRusak), 'bulan');
    assert.equal(simpanTampilan('tabel', penyimpanRusak), false);
  });

  it('tanpa penyimpanan sama sekali (mis. di luar peramban) memakai Bulan', () => {
    assert.equal(bacaTampilan(null), 'bulan');
    assert.equal(simpanTampilan('tabel', null), false);
    assert.equal(penyimpanLokal(), undefined);
  });
});

describe('pilihan tampilan', () => {
  it('urutan Bulan, Tahun, Tabel; ketiganya tersedia dan sama dengan yang boleh diingat', () => {
    assert.deepEqual(PILIHAN_TAMPILAN.map((p) => p.label), ['Bulan', 'Tahun', 'Tabel']);
    assert.ok(PILIHAN_TAMPILAN.every((p) => p.tersedia === true));
    assert.deepEqual([...TAMPILAN_TERSEDIA], ['bulan', 'tahun', 'tabel']);
    assert.deepEqual(PILIHAN_TAMPILAN.filter((p) => p.tersedia).map((p) => p.nilai), [...TAMPILAN_TERSEDIA]);
  });
});

describe('menerima pilihan tampilan', () => {
  it('menerima Bulan, Tahun, dan Tabel; menolak nilai asing dan kosong', () => {
    assert.equal(terimaTampilan('bulan'), 'bulan');
    assert.equal(terimaTampilan('tabel'), 'tabel');
    assert.equal(terimaTampilan('tahun'), 'tahun');
    assert.equal(terimaTampilan('asing'), null);
    assert.equal(terimaTampilan(null), null);
    assert.equal(terimaTampilan(undefined), null);
  });
});
