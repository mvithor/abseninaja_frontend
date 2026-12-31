// Membuat pengumuman dari halaman: komponen halaman dan dialog ASLI dengan TanStack Query, router, dan react-dom klien
// (DOM mini utils/ujiDom.js). Yang dihitung: GET daftar sesudah kiriman diterima.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../../../utils/ujiDom.js';

const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));
const JALUR = '/api/v1/admin-sekolah/pengumuman';
const HALAMAN_SATU = `${JALUR}?halaman=1&per_halaman=20`;
const wajib = createRequire(import.meta.url);

const MUI_TIRUAN = `
const React = require('react');
const BOLEH = /^(id|role|aria-|data-|on[A-Z]|type|hidden|disabled|href|to)/;
const buat = (tag) => React.forwardRef(({ component, children, ...p }, ref) => {
  const tipe = component ?? tag;
  // Isian dibiarkan tak terkendali: uji memanggil onChange langsung.
  const anak = tipe === 'input' || tipe === 'textarea' ? undefined : children;
  return React.createElement(tipe, { ...Object.fromEntries(Object.entries(p).filter(([k]) => BOLEH.test(k))), ref }, anak);
});
const Buka = ({ open, children }) => (open ? React.createElement('div', null, children) : null);
const Kosong = () => null;
module.exports = {
  Box: buat('div'), Button: buat('button'), ButtonBase: buat('button'), Typography: buat('span'), Paper: buat('div'),
  Table: buat('table'), TableHead: buat('thead'), TableBody: buat('tbody'), TableRow: buat('tr'), TableCell: buat('td'),
  Dialog: Buka, Popover: Buka, Portal: ({ children }) => children ?? null, Pagination: Kosong, Skeleton: Kosong,
  CircularProgress: Kosong, useMediaQuery: () => false,
  useTheme: () => ({ admin: { kurangiGerak: true, warna: {}, status: {}, merek: {} } }),
};
`;
const IKON_TIRUAN = `
const Ikon = () => null;
const proksi = new Proxy(Function.prototype, { get: (s, k) => (typeof k !== 'string' || k in s || k === '__esModule' ? s[k] : Ikon) });
module.exports = Object.setPrototypeOf(function ikon() {}, proksi);
`;
const TIRUAN = {
  '^@mui/material$': MUI_TIRUAN,
  '^@tabler/icons-react$': IKON_TIRUAN,
  'SemesterKosong$': 'export default () => null;',
  // Deteksi lapisan memakai selektor MUI asli, yang tidak ada di DOM mini.
  '(^|/)lapisan\\.js$': 'export const useAdaLapisan = () => false;',
  'IsianJamString\\.jsx$': 'export default () => null;',
  'IsianTanggalString\\.jsx$': 'export default () => null;',
  '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__klien.get(...a), post: (...a) => globalThis.__klien.post(...a) };',
};
const plugin = {
  name: 'tiruan-buat',
  setup(b) {
    b.onResolve({ filter: /^(react|react-dom|scheduler)(\/.*)?$/ }, (arg) => ({ path: wajib.resolve(arg.path), external: true }));
    Object.keys(TIRUAN).forEach((pola, i) => {
      b.onResolve({ filter: new RegExp(pola) }, () => ({ path: String(i), namespace: 'tiruan' }));
    });
    b.onLoad({ filter: /.*/, namespace: 'tiruan' }, (arg) => ({
      contents: Object.values(TIRUAN)[Number(arg.path)], loader: 'js', resolveDir: AKAR_SRC,
    }));
  },
};

let m;
before(async () => {
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-buat-pgm-')), 'bundel.cjs');
  await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, useSearchParams } from 'react-router-dom';
        import { Provider } from 'react-redux';
        import { configureStore } from '@reduxjs/toolkit';
        import { QueryClient, QueryClientProvider, notifyManager } from '@tanstack/react-query';
        import HalamanPengumuman from 'src/apps/admin-sekolah/pengumuman/HalamanPengumuman.jsx';
        const { act } = React;
        export {
          React, act, createRoot, MemoryRouter, useSearchParams, Provider, configureStore, QueryClient, QueryClientProvider,
          notifyManager, HalamanPengumuman,
        };
      `,
      resolveDir: AKAR_SRC,
      loader: 'js',
    },
    outfile: keluar,
    bundle: true,
    format: 'cjs',
    platform: 'browser',
    jsx: 'automatic',
    logLevel: 'silent',
    alias: { src: AKAR_SRC.replace(/\/$/, '') },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{"DEV":false}' },
    loader: { '.svg': 'empty', '.png': 'empty', '.css': 'empty' },
    plugins: [plugin],
  });
  m = wajib(keluar);
});

let dom;
let root;
let klien;
let ambil;
let aturUrl;
let url;
let actSebelum;

beforeEach(() => {
  actSebelum = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom = pasangDomUji();
  ambil = [];
  const BARIS = { id: 'a1', judul: 'Rapor', tujuan: ['wali'], cakupan: 'semua', status: 'ditarik', penerima: 2, dibaca: 1 };
  globalThis.__klien = {
    get: async (jalur) => {
      ambil.push(jalur);
      return jalur.startsWith(`${JALUR}?`) ? { data: { data: [BARIS], meta: { total: 45 } } } : { data: { data: [] } };
    },
    post: async () => {
      ambil.push('POST');
      return { data: { data: { id: 'b2', status: 'terkirim' } } };
    },
  };
  root = m.createRoot(dom.akar);
  klien = new m.QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(async () => {
  await m.act(async () => { root.unmount(); });
  klien.clear();
  dom.lepas();
  delete globalThis.__klien;
  if (actSebelum === undefined) delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  else globalThis.IS_REACT_ACT_ENVIRONMENT = actSebelum;
});

const aksi = (fn) => m.act(async () => { fn(); });
/** Sampai tidak ada lagi permintaan atau pemberitahuan TanStack yang tertunda. */
const tenang = async () => {
  for (let i = 0; i < 6; i += 1) await m.act(async () => { await new Promise((r) => setTimeout(r, 5)); });
};
const Pengintai = () => {
  const [sp, setSp] = m.useSearchParams();
  url = sp.toString();
  aturUrl = setSp;
  return null;
};
const pasang = async (cari) => {
  const h = m.React.createElement;
  const toko = m.configureStore({
    reducer: { user: (s = { userId: 'u1', sekolahId: 's1', role: 'admin sekolah', timezone_sekolah: 'Asia/Jakarta' }) => s },
  });
  await aksi(() => root.render(h(m.Provider, { store: toko }, h(m.QueryClientProvider, { client: klien },
    h(m.MemoryRouter, { initialEntries: [`/dashboard/admin-sekolah/pengumuman${cari}`] }, h(m.HalamanPengumuman), h(Pengintai))))));
  await tenang();
};
const tombol = (teks) => dom.dokumen.body.querySelectorAll('button').find((el) => el.textContent === teks);
const isi = (id, nilai) => {
  const el = dom.dokumen.body.querySelector(`[id="${id}"]`);
  const prop = el[Object.keys(el).find((k) => k.startsWith('__reactProps'))];
  return aksi(() => prop.onChange({ target: { value: nilai } }));
};
const kirimPengumuman = async () => {
  await aksi(() => tombol('Buat pengumuman').klik());
  await tenang();
  await isi('pgm-judul', 'Rapor');
  await isi('pgm-isi', 'Sabtu.');
  ambil.length = 0;
  await aksi(() => tombol('Kirim pengumuman').klik());
  await tenang();
};
const ambilDaftar = () => ambil.filter((j) => j.startsWith(`${JALUR}?`));

describe('buat pengumuman dari halaman', () => {
  it('dari saringan dan halaman kedua: kembali ke halaman pertama dengan satu GET, tanpa mengambil daftar lama', async () => {
    await pasang('?status=ditarik&halaman=2');
    assert.deepEqual(ambilDaftar(), [`${JALUR}?halaman=2&per_halaman=20&status=ditarik`]);
    await kirimPengumuman();
    assert.equal(ambil[0], 'POST');
    assert.equal(url, '');
    assert.deepEqual(ambilDaftar(), [HALAMAN_SATU]);
  });

  it('halaman pertama yang sudah ada di cache tetap diambil ulang, sekali', async () => {
    await pasang('');
    await aksi(() => aturUrl(new URLSearchParams('status=ditarik')));
    await tenang();
    await kirimPengumuman();
    assert.deepEqual(ambilDaftar(), [HALAMAN_SATU]);
  });

  it('dari halaman pertama tanpa saringan: daftar yang sedang tampil disegarkan sekali', async () => {
    await pasang('');
    await kirimPengumuman();
    assert.deepEqual(ambilDaftar(), [HALAMAN_SATU]);
  });
});
