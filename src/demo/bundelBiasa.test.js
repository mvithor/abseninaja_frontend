// Penjaga murah: build tanpa `VITE_DEMO` tidak membawa satu byte pun dari `src/demo` (data, adapter, maupun tombol).
// Memakai esbuild milik Vite dengan env build biasa; paket npm dibiarkan luar sehingga selesai dalam hitungan detik.
// Build Vite penuh diperiksa dengan mencari `PENANDA-DEMO` di `dist/`.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { PESAN_TIDAK_DIBUKA } from './bukaDiSini.js';
import { PENANDA_DEMO } from './penjaga.js';

const SRC = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
// Teks tampilan demo: harus hilang di build biasa dan (kontrol positif) ditemukan di build demo.
const TEKS_DEMO = ['Masuk sebagai', PESAN_TIDAK_DIBUKA];

const bundel = async (demo) => {
  const hasil = await build({
    entryPoints: [`${SRC}/index.jsx`],
    bundle: true,
    splitting: true,
    format: 'esm',
    outdir: `${SRC}/../dist-uji`,
    write: false,
    metafile: true,
    // Cabang `if (false)` dibuang seperti pada build produksi.
    minifySyntax: true,
    jsx: 'automatic',
    logLevel: 'silent',
    alias: { src: SRC },
    define: {
      'import.meta.env.DEV': 'false',
      'import.meta.env.VITE_DEMO': demo ? '"1"' : 'undefined',
    },
    loader: { '.png': 'empty', '.jpg': 'empty', '.jpeg': 'empty', '.svg': 'empty', '.webp': 'empty', '.css': 'empty' },
    packages: 'external',
  });
  const dariDemo = Object.values(hasil.metafile.outputs)
    .flatMap((keluaran) => Object.entries(keluaran.inputs))
    .filter(([berkas, isi]) => berkas.includes('src/demo/') && isi.bytesInOutput > 0)
    .map(([berkas]) => berkas);
  return { dariDemo, teks: hasil.outputFiles.map((f) => f.text).join('\n') };
};

describe('build biasa bebas demo', () => {
  it('tanpa VITE_DEMO: tidak ada modul atau penanda src/demo', async () => {
    const { dariDemo, teks } = await bundel(false);
    assert.deepEqual(dariDemo, []);
    assert.ok(!teks.includes(PENANDA_DEMO));
    for (const penanda of TEKS_DEMO) assert.ok(!teks.includes(penanda), penanda);
  });

  it('dengan VITE_DEMO=1 penjaga ini memang melihat modul demo', async () => {
    const { dariDemo, teks } = await bundel(true);
    assert.ok(dariDemo.length > 5);
    assert.ok(teks.includes(PENANDA_DEMO));
    for (const penanda of TEKS_DEMO) assert.ok(teks.includes(penanda), penanda);
  });

  it('awal.js adalah impor pertama di index.jsx', () => {
    const impor = readFileSync(`${SRC}/index.jsx`, 'utf8').match(/^import .*$/m)[0];
    assert.equal(impor, "import './demo/awal.js';");
  });
});
