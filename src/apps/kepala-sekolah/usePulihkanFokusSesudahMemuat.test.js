// Pemilihan tujuan fokus sesudah pemuatan (murni, tanpa DOM).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { tentukanTargetFokus } from './usePulihkanFokusSesudahMemuat.js';

const el = (nama, ubah = {}) => ({ nama, isConnected: true, disabled: false, focus() {}, ...ubah });
const BODY = el('body');
const WADAH = el('wadah');

describe('tentukanTargetFokus', () => {
  it('kontrol terakhir yang masih terpasang dan aktif didahulukan', () => {
    const tombol = el('tombol');
    assert.equal(tentukanTargetFokus({ aktif: BODY, body: BODY, wadah: WADAH, terakhir: tombol, cadangan: el('judul') }), tombol);
  });

  it('kontrol terakhir sudah terlepas dari DOM (mis. tombol halaman saat kartu memuat): judul hasil', () => {
    const judul = el('judul');
    assert.equal(tentukanTargetFokus({ aktif: BODY, body: BODY, wadah: WADAH, terakhir: el('tombol', { isConnected: false }), cadangan: judul }), judul);
  });

  it('kontrol terakhir masih terkunci: judul hasil', () => {
    const judul = el('judul');
    assert.equal(tentukanTargetFokus({ aktif: null, body: BODY, wadah: WADAH, terakhir: el('t', { disabled: true }), cadangan: judul }), judul);
  });

  it('fokus yang sudah berada di tempat lain tidak dicuri', () => {
    assert.equal(tentukanTargetFokus({ aktif: el('lain'), body: BODY, wadah: WADAH, terakhir: el('t'), cadangan: el('judul') }), null);
  });

  it('tanpa interaksi sebelumnya (pemuatan awal) tidak memindahkan fokus', () => {
    assert.equal(tentukanTargetFokus({ aktif: BODY, body: BODY, wadah: WADAH, terakhir: null, cadangan: el('judul') }), null);
  });

  it('tanpa kontrol maupun judul yang dapat difokuskan: tidak ada tujuan', () => {
    assert.equal(tentukanTargetFokus({ aktif: BODY, body: BODY, wadah: WADAH, terakhir: el('t', { isConnected: false }), cadangan: el('j', { isConnected: false }) }), null);
  });
});
