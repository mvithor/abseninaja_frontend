import test from 'node:test';
import assert from 'node:assert/strict';
import { ambilDeviceId } from './deviceId.js';

const penyimpananPalsu = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), clear: () => m.clear() };
};

test('deviceId stabil per browser, baru setelah penyimpanan dibersihkan', () => {
  const p = penyimpananPalsu();
  const a = ambilDeviceId(p);
  assert.match(a, /^web-/);
  assert.ok(a.length <= 128);
  assert.equal(ambilDeviceId(p), a, 'pemanggilan kedua memakai ID yang sama');
  p.clear();
  assert.notEqual(ambilDeviceId(p), a, 'setelah logout (localStorage.clear) ID dibuat ulang');
});

test('deviceId tetap tersedia bila localStorage diblokir', () => {
  const rusak = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.match(ambilDeviceId(rusak), /^web-/);
});
