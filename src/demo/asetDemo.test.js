// Penjaga build Vite sungguhan: dengan folder berkas demo TERISI, build tanpa `VITE_DEMO` tidak menerbitkan satu pun
// berkasnya. `bundelBiasa.test.js` (esbuild) tidak melihat ini, karena aset diterbitkan Vite saat modul dimuat, sebelum
// cabang mati dibuang.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const DEMO = fileURLToPath(new URL('.', import.meta.url));
// 15 byte, jadi bentuk base64-nya utuh di dalam `data:`.
const KANARI = 'KANARI-ASET-DEM';
const BERKAS = ['berkas/k.pdf', 'berkas/k.png', 'berkas/k.svg', 'berkas/k.xlsx', 'berkas/k.bin', 'berkas-peraga/k.pdf', 'rekaman/k.json'];

describe('build Vite biasa tidak menerbitkan berkas demo', () => {
  let akar;

  before(() => {
    akar = realpathSync(mkdtempSync(path.join(tmpdir(), 'aset-demo-')));
    cpSync(DEMO, path.join(akar, 'demo'), { recursive: true, filter: (asal) => !/[\\/](rekaman|berkas|berkas-peraga)$/.test(asal) });
    BERKAS.forEach((nama) => {
      mkdirSync(path.join(akar, 'demo', path.dirname(nama)), { recursive: true });
      writeFileSync(path.join(akar, 'demo', nama), nama.endsWith('.json') ? JSON.stringify({ isi: KANARI }) : KANARI);
    });
    symlinkSync(realpathSync(path.join(DEMO, '../../node_modules')), path.join(akar, 'node_modules'));
    writeFileSync(path.join(akar, 'main.js'), `if (import.meta.env.VITE_DEMO === '1') {
  import('./demo/sumber.js').then(({ sumber }) => sumber.siapkanBerkas([]));
}
`);
  });

  after(() => rmSync(akar, { recursive: true, force: true }));

  const bangun = async (demo) => {
    const keluar = path.join(akar, demo ? 'dist-demo' : 'dist-biasa');
    await build({
      configFile: false,
      root: akar,
      envDir: akar,
      logLevel: 'silent',
      define: { 'import.meta.env.VITE_DEMO': demo ? '"1"' : 'undefined' },
      build: { outDir: keluar, minify: false, rollupOptions: { input: path.join(akar, 'main.js') } },
    });
    const nama = readdirSync(keluar, { recursive: true, withFileTypes: true }).filter((d) => d.isFile()).map((d) => d.name);
    const teks = readdirSync(keluar, { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
      .map((d) => readFileSync(path.join(d.parentPath, d.name), 'utf8')).join('\n');
    return { nama, teks };
  };
  const tandaBase64 = Buffer.from(KANARI).toString('base64');

  it('tanpa VITE_DEMO: hanya JavaScript, tanpa isi berkas demo', async () => {
    const { nama, teks } = await bangun(false);
    assert.deepEqual(nama.filter((n) => !n.endsWith('.js')), []);
    assert.ok(!teks.includes(KANARI));
    assert.ok(!teks.includes(tandaBase64));
  });

  it('dengan VITE_DEMO=1 isi berkasnya ikut di dalam modul, bukan sebagai aset', async () => {
    const { nama, teks } = await bangun(true);
    assert.deepEqual(nama.filter((n) => !n.endsWith('.js')), []);
    assert.ok(teks.includes(tandaBase64));
  });
});
