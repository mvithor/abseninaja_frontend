import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ceritaUntukPeran } from './peran.js';

const baca = (nama) => JSON.parse(readFileSync(new URL(nama, import.meta.url), 'utf8'));
const cerita = baca('./cerita.json');
const daftarPeran = baca('./peran.json');
const PMB = /^\/dashboard\/admin-sekolah\/ppdb-/;

test('cerita PMB admin sekolah tampil di bawah Admin PMB, tanpa kembar dan tanpa mengubah cerita lain', () => {
  const hasil = ceritaUntukPeran(cerita, ['admin-sekolah', 'admin-ppdb']);
  const milikPmb = hasil.filter((c) => c.peran === 'admin-ppdb');
  assert.ok(milikPmb.length >= 3, `hanya ${milikPmb.length} cerita PMB`);
  assert.ok(milikPmb.every((c) => PMB.test(c.jalur)));
  assert.equal(hasil.filter((c) => c.peran === 'admin-sekolah' && PMB.test(c.jalur)).length, 0);
  assert.equal(hasil.length, cerita.length);
  assert.deepEqual(hasil.map((c) => c.id), cerita.map((c) => c.id));
});

test('tanpa rekaman Admin PMB ceritanya tetap milik admin sekolah', () => {
  assert.deepEqual(ceritaUntukPeran(cerita, ['admin-sekolah']), cerita);
  assert.deepEqual(ceritaUntukPeran(undefined, ['admin-ppdb']), []);
});

test('Admin PMB mendarat di ringkasan PPDB, rute yang memang ada', () => {
  const { awal } = daftarPeran.find((b) => b.peran === 'admin-ppdb');
  assert.equal(awal, '/dashboard/admin-sekolah/ppdb-overview');
  assert.match(readFileSync(new URL('../routes/Router.jsx', import.meta.url), 'utf8'), /path: 'ppdb-overview'/);
});
