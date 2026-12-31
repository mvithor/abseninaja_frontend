import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { susunUnggahSumber } from './pluginSumber.js';

const LENGKAP = { SENTRY_AUTH_TOKEN: 'token-karangan', SENTRY_ORG: 'org-karangan', SENTRY_PROJECT: 'proyek-karangan' };

const susun = (env) => {
  const catatan = { opsi: [], peringatan: [] };
  const hasil = susunUnggahSumber({
    env,
    rilis: 'abseninaja-web@0.1.0+lokal',
    pluginSentry: (opsi) => { catatan.opsi.push(opsi); return [{ name: 'sentry-tiruan' }]; },
    peringatkan: (pesan) => catatan.peringatan.push(pesan),
  });
  return { hasil, catatan };
};

describe('susunUnggahSumber', () => {
  it('tanpa token: tanpa source map, tanpa plugin, tanpa mengubah lingkungan', () => {
    const env = {};
    const { hasil, catatan } = susun(env);
    assert.deepEqual(hasil, { sourcemap: false, plugins: [] });
    assert.deepEqual(catatan, { opsi: [], peringatan: [] });
    assert.deepEqual(env, {});
  });

  it('token tanpa organisasi dan proyek: sama, dengan peringatan', () => {
    const { hasil, catatan } = susun({ SENTRY_AUTH_TOKEN: 'token-karangan' });
    assert.equal(hasil.sourcemap, false);
    assert.equal(catatan.peringatan.length, 1);
  });

  it('lengkap: source map tersembunyi, tanpa telemetri plugin maupun CLI, dan .map dihapus', () => {
    const env = { ...LENGKAP };
    const { hasil, catatan } = susun(env);
    assert.equal(hasil.sourcemap, 'hidden');
    const [opsi] = catatan.opsi;
    assert.equal(opsi.telemetry, false);
    // CLI `sentry` yang dipakai plugin punya telemetri sendiri; `telemetry: false` tidak menjangkaunya.
    assert.equal(env.SENTRY_CLI_NO_TELEMETRY, '1');
    assert.equal(opsi.org, 'org-karangan');
    assert.equal(opsi.project, 'proyek-karangan');
    assert.equal(opsi.release.name, 'abseninaja-web@0.1.0+lokal');
    assert.equal(opsi.release.inject, false);
    assert.equal(opsi.release.setCommits, false);
    assert.deepEqual(hasil.plugins.map((p) => p.name), ['sentry-tiruan', 'abseninaja-hapus-sourcemap']);
  });

  it('kegagalan unggah menjadi peringatan tanpa token, bukan menggagalkan build', () => {
    const { catatan } = susun({ ...LENGKAP });
    assert.doesNotThrow(() => catatan.opsi[0].errorHandler(new Error('401 token-karangan ditolak')));
    assert.match(catatan.peringatan[0], /source map/i);
    assert.doesNotMatch(catatan.peringatan[0], /token-karangan/);
  });

  it('beberapa kegagalan beruntun dalam satu build hanya memberi satu peringatan', () => {
    const { catatan } = susun({ ...LENGKAP });
    catatan.opsi[0].errorHandler(new Error('Failed to create release'));
    catatan.opsi[0].errorHandler(new Error('Failed to get chunk upload options'));
    assert.equal(catatan.peringatan.length, 1);
  });

  it('berkas .map yang sudah hilang saat akan dihapus tidak menggagalkan build', async () => {
    const { hasil } = susun({ ...LENGKAP });
    const pembersih = hasil.plugins.at(-1);
    const keluar = mkdtempSync(join(tmpdir(), 'dist-uji-'));
    writeFileSync(join(keluar, 'a.js.map'), 'x');
    pembersih.configResolved({ root: keluar, build: { outDir: '.' } });
    // Dua pembersih berjalan bersamaan: keduanya melihat berkas yang sama, satu kalah cepat.
    await assert.doesNotReject(Promise.all([pembersih.closeBundle(), pembersih.closeBundle()]));
    assert.deepEqual(await readdir(keluar), []);
  });

  it('semua berkas .map di folder keluaran dihapus walau unggah tidak berjalan', async () => {
    const { hasil } = susun({ ...LENGKAP });
    const pembersih = hasil.plugins.at(-1);
    const keluar = mkdtempSync(join(tmpdir(), 'dist-uji-'));
    mkdirSync(join(keluar, 'assets'));
    for (const berkas of ['assets/a.js', 'assets/a.js.map', 'assets/a.css.map', 'sisa.map']) writeFileSync(join(keluar, berkas), 'x');
    pembersih.configResolved({ root: keluar, build: { outDir: '.' } });
    await pembersih.closeBundle();
    assert.equal(existsSync(join(keluar, 'assets/a.js')), true);
    for (const berkas of ['assets/a.js.map', 'assets/a.css.map', 'sisa.map']) {
      assert.equal(existsSync(join(keluar, berkas)), false, berkas);
    }
  });
});
