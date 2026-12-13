// Penjaga pelepasan lapisan kaca: latar gradasi, permukaan tembus pandang, dan konteks kaca tidak boleh kembali.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const FOLDER = fileURLToPath(new URL('.', import.meta.url));
const AKAR_SRC = fileURLToPath(new URL('../..', import.meta.url));

const ENTRI = `
import { renderToStaticMarkup } from 'react-dom/server';
import PanggungGlass from 'src/components/glass/PanggungGlass';
import { useGlass } from 'src/components/glass/glassContext';
export * from 'src/components/glass/glassGaya';
export * from 'src/components/glass/gayaDasbor';

const Intip = () => <i>kaca={String(useGlass())}</i>;
export const render = (penuh) => renderToStaticMarkup(<PanggungGlass penuh={penuh}><Intip /></PanggungGlass>);
`;

const TEMA = { palette: { mode: 'light', background: { paper: '#fff' }, divider: '#eee', action: { hover: '#fafafa' } } };

describe('lapisan kaca tetap dilepas', () => {
  let m;
  before(async () => {
    const folder = mkdtempSync(join(tmpdir(), 'uji-kaca-'));
    try {
      const keluar = join(folder, 'bundel.cjs');
      await build({
        stdin: { contents: ENTRI, resolveDir: AKAR_SRC, loader: 'jsx' },
        outfile: keluar,
        bundle: true,
        format: 'cjs',
        platform: 'node',
        jsx: 'automatic',
        logLevel: 'silent',
        alias: { src: AKAR_SRC.replace(/\/$/, '') },
      });
      m = createRequire(import.meta.url)(keluar);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('folder glass tanpa backdrop-filter dan radial-gradient', () => {
    const berkas = readdirSync(FOLDER).filter((n) => /\.jsx?$/.test(n) && !/\.test\.js$/.test(n));
    assert.ok(berkas.length >= 5, 'pemindaian menemukan berkas glass');
    berkas.forEach((nama) => {
      assert.doesNotMatch(readFileSync(join(FOLDER, nama), 'utf8'), /backdrop-?filter|radial-?gradient/i, nama);
    });
  });

  it('PanggungGlass tidak menyediakan konteks kaca', () => {
    for (const penuh of [false, true]) assert.match(m.render(penuh), /kaca=(<!-- -->)?false/);
  });

  it('permukaan kartu solid, sudut 12px, tanpa bayangan', () => {
    const harapan = { backgroundColor: '#fff', backgroundImage: 'none', border: '1px solid #eee', boxShadow: 'none' };
    for (const nama of ['permukaanGlass', 'permukaanKacaRingan', 'permukaanDasborRingan']) {
      assert.deepEqual(m[nama](TEMA), harapan, nama);
    }
    assert.equal(m.RADIUS_KACA, '12px');
    assert.equal(m.RADIUS_DASBOR, '12px');
  });
});
