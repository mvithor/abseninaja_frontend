// Render NYATA (react-dom + DOM mini) pindah peran dengan react-router dan `ProtectedRoute` asli. Perubahan sesi di Redux
// dirender lebih dulu daripada perpindahan rute, jadi urutan yang salah berakhir di /forbidden.
import { mkdtempSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../utils/ujiDom.js';

const AKAR_SRC = fileURLToPath(new URL('../', import.meta.url));
const wajib = createRequire(import.meta.url);

const TIRUAN = {
  'axiosInstance': 'export default { get: async () => ({ data: {} }) };',
  'isTokenExpired': 'export default () => false;',
};

const plugin = {
  name: 'tiruan-pindah',
  setup(b) {
    // React dari node_modules: `act` di dalam bundel menahan proses tetap hidup.
    b.onResolve({ filter: /^(react|react-dom|scheduler)(\/.*)?$/ }, (arg) => ({ path: wajib.resolve(arg.path), external: true }));
    b.onResolve({ filter: /^src\/utils\/(axiosInstance|isTokenExpired)$/ }, (arg) => ({ path: arg.path.split('/').pop(), namespace: 'tiruan' }));
    b.onResolve({ filter: /^@mui\/material$/ }, () => ({ path: 'mui', namespace: 'tiruan' }));
    b.onLoad({ filter: /.*/, namespace: 'tiruan' }, (arg) => ({
      contents: TIRUAN[arg.path] ?? 'export const Box = () => null; export const CircularProgress = () => null;', loader: 'js',
    }));
  },
};

let m;
let dom;
before(async () => {
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-pindah-')), 'bundel.cjs');
  await build({
    stdin: {
      contents: `
        import React, { act } from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
        import { Provider } from 'react-redux';
        import { configureStore } from '@reduxjs/toolkit';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import ProtectedRoute from 'src/components/protected-route/ProtectedRoutes.jsx';
        export { React, act, createRoot, MemoryRouter, Routes, Route, useLocation, Provider, configureStore, QueryClient,
          QueryClientProvider, ProtectedRoute };
        export { usePindahPeran, JALUR_PINDAH } from './pindahPeran.js';
      `,
      resolveDir: join(AKAR_SRC, 'demo'),
      loader: 'js',
    },
    outfile: keluar,
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    jsx: 'automatic',
    logLevel: 'silent',
    alias: { src: AKAR_SRC.replace(/\/$/, '') },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [plugin],
  });
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom = pasangDomUji();
  m = wajib(keluar);
});
after(() => { dom?.lepas(); });

test('pindah peran sampai ke halaman peran baru, bukan /forbidden', async () => {
  const toko = m.configureStore({
    reducer: { user: (s = { role: 'guru', accessToken: 'x' }, a) => (a.type === 'masuk' ? { role: a.role, accessToken: 'y' } : s) },
  });
  let lokasi;
  let pindah;
  const jejak = [];
  const h = m.React.createElement;
  const Alat = () => {
    lokasi = m.useLocation().pathname;
    if (jejak.at(-1) !== lokasi) jejak.push(lokasi);
    pindah = m.usePindahPeran();
    return null;
  };
  const rute = (path, element) => h(m.Route, { key: path, path, element });
  const terjaga = (role, path) => h(m.Route, { key: role, element: h(m.ProtectedRoute, { allowedRoles: [role] }) }, rute(path, h('p', null, role)));
  const root = m.createRoot(dom.akar);
  const kueri = new m.QueryClient();
  await m.act(async () => {
    root.render(h(m.Provider, { store: toko }, h(m.QueryClientProvider, { client: kueri },
      h(m.MemoryRouter, { initialEntries: ['/guru'] }, h(Alat), h(m.Routes, null,
        terjaga('guru', '/guru'), terjaga('kepala sekolah', '/kepsek'),
        rute(m.JALUR_PINDAH, h('p', null, 'pindah')), rute('/forbidden', h('p', null, 'ditolak')))))));
  });
  assert.equal(lokasi, '/guru');
  await m.act(async () => { pindah(() => toko.dispatch({ type: 'masuk', role: 'kepala sekolah' }), '/kepsek'); });
  assert.equal(lokasi, '/kepsek');
  assert.ok(!jejak.includes('/forbidden'), `lewat /forbidden: ${jejak.join(' -> ')}`);
  await m.act(async () => { root.unmount(); });
  // Pewaktu pembuangan cache menahan proses uji bila tidak dibersihkan.
  kueri.clear();
});

test('rute perantara terdaftar di Router, hanya pada mode demo', () => {
  const router = readFileSync(join(AKAR_SRC, 'routes/Router.jsx'), 'utf8');
  assert.match(router, /import\.meta\.env\.VITE_DEMO === '1' \? \[[^\]]*path: '\/demo\/pindah'/s);
});
