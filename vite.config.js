import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import svgr from 'vite-plugin-svgr';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import path from 'path';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { buatRilis } from './src/utils/telemetri/konfigurasi.js';
import { susunUnggahSumber } from './src/utils/telemetri/pluginSumber.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const { version } = JSON.parse(readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'));

export default defineConfig(({ command }) => {
  // `COMMIT_REF` disediakan Netlify pada setiap build.
  const rilis = buatRilis({ versi: version, komit: process.env.COMMIT_REF });
  const sumber = command === 'build'
    ? susunUnggahSumber({ env: process.env, rilis, pluginSentry: sentryVitePlugin })
    : { sourcemap: false, plugins: [] };

  return {
    plugins: [react(), svgr(), ...sumber.plugins],
    define: {
      'import.meta.env.VITE_SENTRY_RELEASE': JSON.stringify(rilis),
      // Membuang kode debug dan tracing SDK Sentry dari bundel.
      __SENTRY_DEBUG__: false,
      __SENTRY_TRACING__: false,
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
