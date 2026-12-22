// Jam demo dan penjaga jaringan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { WAKTU_DEMO, pasangJam } from './jam.js';
import { KEBIJAKAN, pasangMeta, pasangPenjagaJaringan } from './penjaga.js';

const denganJam = async (uji) => {
  const lingkup = { Date };
  const pulihkan = pasangJam(lingkup);
  try {
    await uji(lingkup.Date, Date);
  } finally {
    pulihkan();
  }
};

describe('jam demo', () => {
  it('Rabu 16 Des 2026 10.30 WIB pada new Date(), Date.now(), dan Date()', () => denganJam((D) => {
    const awal = Date.parse(WAKTU_DEMO);
    assert.ok(Math.abs(D.now() - awal) < 1000);
    assert.ok(Math.abs(new D().getTime() - awal) < 1000);
    assert.match(D(), /Dec 16 2026/);
    assert.equal(new D().toISOString().slice(0, 10), '2026-12-16');
  }));

  it('tetap berjalan', () => denganJam(async (D) => {
    const mulai = D.now();
    await new Promise((r) => { setTimeout(r, 30); });
    assert.ok(D.now() - mulai >= 20);
  }));

  it('tanggal berargumen tidak digeser; instanceof dan constructor tetap benar', () => denganJam((D, Asli) => {
    assert.equal(new D('2020-01-02T00:00:00Z').getTime(), Date.parse('2020-01-02T00:00:00Z'));
    assert.equal(new D(2020, 0, 2).getFullYear(), 2020);
    assert.equal(D.UTC(2020, 0, 1), Asli.UTC(2020, 0, 1));
    assert.ok(new D() instanceof Asli);
    assert.ok(new Asli('2020-01-01') instanceof D);
    assert.equal(new (new D().constructor)().getUTCFullYear(), 2026);
  }));
});

describe('penjaga jaringan demo', () => {
  const lingkupTiruan = () => {
    const dipanggil = [];
    class Xhr { open(metode, url) { dipanggil.push(url); } }
    return { dipanggil, XMLHttpRequest: Xhr, fetch: async (url) => { dipanggil.push(url); return 'ok'; } };
  };

  it('fetch dan XHR ke jalur API ditolak, origin mana pun', async () => {
    const lingkup = lingkupTiruan();
    pasangPenjagaJaringan(lingkup);
    for (const url of ['/api/v1/x', 'https://api.lain.test/api/v1/x', 'api/v1/x', { url: 'https://a.test/api/v1' }]) {
      await assert.rejects(lingkup.fetch(url), /diblokir di mode demo/);
    }
    assert.throws(() => new lingkup.XMLHttpRequest().open('GET', '/api/v1/x'), /diblokir/);
    assert.deepEqual(lingkup.dipanggil, []);
  });

  it('aset situs, data, dan blob tetap jalan', async () => {
    const lingkup = lingkupTiruan();
    pasangPenjagaJaringan(lingkup);
    await lingkup.fetch('/assets/contoh.pdf');
    await lingkup.fetch('data:application/pdf;base64,AA/api/BB');
    new lingkup.XMLHttpRequest().open('GET', 'blob:https://situs.test/123');
    assert.equal(lingkup.dipanggil.length, 3);
  });

  it('meta CSP connect-src hanya origin sendiri dan robots noindex', () => {
    const meta = [];
    pasangMeta({
      createElement: () => { const a = {}; return { atribut: a, setAttribute: (k, v) => { a[k] = v; } }; },
      head: { appendChild: (el) => meta.push(el.atribut) },
    });
    assert.deepEqual(meta, [
      { 'http-equiv': 'Content-Security-Policy', content: KEBIJAKAN },
      { name: 'robots', content: 'noindex, nofollow' },
    ]);
    assert.deepEqual(KEBIJAKAN.split('; '), [
      "connect-src 'self' blob: data:", "img-src 'self' blob: data:", "frame-src 'self' blob:", "media-src 'self' blob: data:",
      "object-src 'none'", "form-action 'self'",
    ]);
  });
});
