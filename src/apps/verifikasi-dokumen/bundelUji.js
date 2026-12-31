// Alat uji VD-W (hanya diimpor berkas `*.test.js`, tidak masuk bundel aplikasi): membundel modul sumber dengan `esbuild`
// milik Vite supaya `import.meta.env` dan alias `src/` bekerja seperti di aplikasi. Tanpa dependensi baru.

import { mkdtempSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

export const AKAR_SRC = fileURLToPath(new URL('../..', import.meta.url));

export async function bundelUji(isi, { plugins = [], env = {} } = {}) {
  const folder = mkdtempSync(join(tmpdir(), 'uji-vd-'));
  try {
    const keluar = join(folder, 'bundel.cjs');
    await build({
      stdin: { contents: isi, resolveDir: AKAR_SRC, loader: 'jsx' },
      outfile: keluar,
      bundle: true,
      format: 'cjs',
      platform: 'browser',
      jsx: 'automatic',
      logLevel: 'silent',
      alias: { src: AKAR_SRC.replace(/\/$/, '') },
      define: {
        'process.env.NODE_ENV': '"development"',
        'import.meta.env': JSON.stringify({ DEV: false, VITE_API_URL: 'http://api.tiruan.test', ...env }),
      },
      loader: { '.svg': 'dataurl', '.png': 'empty', '.jpg': 'empty', '.css': 'empty' },
      plugins,
    });
    return createRequire(import.meta.url)(keluar);
  } finally {
    // Pembuatan dan pemuatan bundel dalam satu blok: direktori sementara dibersihkan pada jalur sukses maupun gagal.
    rmSync(folder, { recursive: true, force: true });
  }
}
