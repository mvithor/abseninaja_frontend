import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';
import { alamatBerkasDemo } from './alamatDemo.js';

const BLOB = 'blob:https://demo.example.com/1f2e#surat.pdf';

/** Modul yang sama dengan env Vite tertentu, seperti hasil build. */
async function denganEnv(demo) {
  const { code } = await transform(readFileSync(new URL('./alamatDemo.js', import.meta.url), 'utf8'), {
    format: 'esm', define: { 'import.meta.env': demo ? '{"VITE_DEMO":"1"}' : '{}' },
  });
  return (await import(`data:text/javascript,${encodeURIComponent(code)}`)).alamatBerkasDemo;
}

test('alamat blob hanya diterima di mode demo', async () => {
  assert.equal(alamatBerkasDemo(BLOB), false);
  assert.equal((await denganEnv(false))(BLOB), false);
  const demo = await denganEnv(true);
  assert.equal(demo(BLOB), true);
  assert.equal(demo('javascript:alert(1)'), false);
  assert.equal(demo(null), false);
});
