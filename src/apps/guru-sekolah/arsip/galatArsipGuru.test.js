// Galat memuat daftar Arsip (rekap, ekskul, perangkat ajar) menjadi keadaan layar.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { uraiGalatArsip } from './galatArsipGuru.js';

const http = (status, data, headers = {}) => ({ response: { status, data, headers } });

describe('uraiGalatArsip', () => {
  it('403: ditolak, pesan server yang aman dipakai, tanpa coba lagi', () => {
    const g = uraiGalatArsip(http(403, { message: 'Akses dicabut.' }));
    assert.equal(g.jenis, 'ditolak');
    assert.equal(g.pesan, 'Akses dicabut.');
    assert.equal(g.bisaCobaLagi, false);
    assert.equal(uraiGalatArsip(http(403, {})).pesan, 'Akses ke Arsip ditolak.');
  });

  it('401: sesi berakhir, tanpa coba lagi', () => {
    const g = uraiGalatArsip(http(401, {}));
    assert.equal(g.jenis, 'sesi');
    assert.equal(g.bisaCobaLagi, false);
  });

  it('429: batas laju dengan detik dari Retry-After; tanpa header memakai bawaan', () => {
    const g = uraiGalatArsip(http(429, {}, { 'retry-after': '12' }));
    assert.equal(g.jenis, 'batas_laju');
    assert.equal(g.detik, 12);
    assert.match(g.pesan, /12 detik/);
    assert.equal(g.bisaCobaLagi, true);
    assert.ok(uraiGalatArsip(http(429, {})).detik > 0);
  });

  it('503: sibuk dengan detik dari Retry-After', () => {
    const g = uraiGalatArsip(http(503, {}, { 'retry-after': '30' }));
    assert.equal(g.jenis, 'sibuk');
    assert.equal(g.detik, 30);
    assert.match(g.pesan, /30 detik/);
  });

  it('404 tanpa kode: rute belum ada; 404 berkode: tahun tidak tersedia', () => {
    assert.equal(uraiGalatArsip(http(404, {})).jenis, 'belum_ada');
    assert.equal(uraiGalatArsip(http(404, { kode: 'TIDAK_DITEMUKAN' })).jenis, 'tahun');
  });

  it('tanpa respons: jaringan; selain itu: umum dengan pesan server yang aman saja', () => {
    assert.equal(uraiGalatArsip(new Error('x')).jenis, 'jaringan');
    assert.equal(uraiGalatArsip(http(500, { message: 'Internal Server Error' })).pesan, 'Arsip gagal dimuat. Coba lagi beberapa saat lagi.');
    assert.equal(uraiGalatArsip(http(500, { message: 'Data rusak.' })).pesan, 'Data rusak.');
    assert.equal(uraiGalatArsip(http(500, {})).jenis, 'umum');
    assert.equal(uraiGalatArsip(undefined).jenis, 'jaringan');
  });
});
