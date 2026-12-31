import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bundelUji } from './bundelUji.js';

// Direktori sementara pribadi: berkas uji lain yang berjalan paralel tidak memengaruhi hitungan.
let akar;
let tmpAsli;
before(() => {
  tmpAsli = process.env.TMPDIR;
  akar = mkdtempSync(join(tmpdir(), 'uji-bundel-'));
  process.env.TMPDIR = akar;
});
after(() => {
  if (tmpAsli === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = tmpAsli;
  rmSync(akar, { recursive: true, force: true });
});

test('bundelUji membersihkan direktori sementara pada jalur sukses', async () => {
  const modul = await bundelUji('export const x = 1;');
  assert.equal(modul.x, 1);
  assert.deepEqual(readdirSync(akar), []);
});

test('bundelUji membersihkan direktori sementara pada jalur gagal (build ditolak atau pemuatan melempar)', async () => {
  await assert.rejects(() => bundelUji("import 'src/tidak-ada-modul-ini.js';"));
  assert.deepEqual(readdirSync(akar), [], 'build gagal');
  await assert.rejects(() => bundelUji("throw new Error('gagal dimuat');"));
  assert.deepEqual(readdirSync(akar), [], 'pemuatan gagal');
});
