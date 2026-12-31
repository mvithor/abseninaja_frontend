import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { uraiGalatDaftarGuru } from './galatDaftarGuru.js';

const galat = (status, headers = {}, data = {}) => ({ response: { status, headers, data } });

describe('uraiGalatDaftarGuru: galat memuat daftar Perangkat Ajar', () => {
  it('403: keadaan kosong tanpa penugasan, bukan kegagalan', () => {
    const g = uraiGalatDaftarGuru(galat(403));
    assert.equal(g.jenis, 'tanpa_penugasan');
    assert.equal(g.bisaCobaLagi, false);
    assert.match(g.pesan, /penugasan/i);
  });

  it('401: sesi berakhir', () => {
    const g = uraiGalatDaftarGuru(galat(401));
    assert.equal(g.jenis, 'sesi');
    assert.match(g.pesan, /sesi/i);
  });

  it('429 dan 503 membaca Retry-After dan menyebut detiknya', () => {
    const a = uraiGalatDaftarGuru(galat(429, { 'retry-after': '12' }));
    assert.equal(a.jenis, 'batas_laju');
    assert.equal(a.detik, 12);
    assert.match(a.pesan, /12 detik/);
    const b = uraiGalatDaftarGuru(galat(503, { 'retry-after': '7' }));
    assert.equal(b.jenis, 'sibuk');
    assert.equal(b.detik, 7);
    assert.equal(b.bisaCobaLagi, true);
  });

  it('429 tanpa header memakai jeda bawaan', () => {
    assert.equal(uraiGalatDaftarGuru(galat(429)).detik, 2);
  });

  it('jaringan putus dan galat lain bisa dicoba lagi', () => {
    assert.equal(uraiGalatDaftarGuru({ code: 'ERR_NETWORK' }).jenis, 'jaringan');
    assert.equal(uraiGalatDaftarGuru(galat(500)).jenis, 'lain');
    assert.equal(uraiGalatDaftarGuru(galat(500)).bisaCobaLagi, true);
  });

  it('pesan tidak memuat kata Anda atau em dash', () => {
    for (const e of [galat(401), galat(403), galat(429), galat(503), galat(500), { code: 'ERR_NETWORK' }]) {
      assert.doesNotMatch(uraiGalatDaftarGuru(e).pesan, /Anda|—/);
    }
  });
});
