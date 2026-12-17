import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import path from 'path';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { pluginDaftarBundel } from './src/utils/telemetri/berkasBundel.js';
import { bacaKonfigurasi, buatRilis } from './src/utils/telemetri/konfigurasi.js';
import { susunUnggahSumber } from './src/utils/telemetri/pluginSumber.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { version } = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'));

export default defineConfig(({ command, mode }) => {
  // `COMMIT_REF` disediakan Netlify pada setiap build.
  const rilis = buatRilis({ versi: version, komit: process.env.COMMIT_REF });
  const sumber = command === 'build'
    ? susunUnggahSumber({ env: process.env, rilis, pluginSentry: sentryVitePlugin })
    : { sourcemap: false, plugins: [] };
  // Satu keputusan dengan saat aplikasi berjalan: DSN kosong atau tidak sah berarti SDK tidak ikut dibundel,
  // dan pelacakan kinerja hanya ikut bila laju `VITE_SENTRY_TRACES_SAMPLE_RATE` > 0.
  const konfigurasi = bacaKonfigurasi({ ...loadEnv(mode, __dirname, 'VITE_'), MODE: mode });
  const nyala = konfigurasi !== null;
  const lacak = konfigurasi?.lajuLacak > 0;

  return {
    plugins: [react(), svgr(), ...(nyala ? [pluginDaftarBundel()] : []), ...sumber.plugins],
    define: {
      'import.meta.env.VITE_SENTRY_RELEASE': JSON.stringify(rilis),
      'import.meta.env.VITE_SENTRY_NYALA': JSON.stringify(nyala),
      // Membuang kode debug SDK Sentry dari bundel, juga kode tracing bila pelacakan mati.
      __SENTRY_DEBUG__: false,
      __SENTRY_TRACING__: lacak,
    },
    resolve: {
      alias: {
        src: path.resolve(__dirname, 'src'),
      },
    },
    build: {
      sourcemap: sumber.sourcemap,
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://localhost:4000',
          changeOrigin: true,
        },
      },
    },
  };
});
