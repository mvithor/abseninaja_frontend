// Tanggal khusus hari (ubah): Date tidak sah dari pemilih tetap sampai ke pemilih, sehingga bingkai galat bawaan MUI
// tampil dan ketikan parsial tidak dikosongkan. Dirender sungguhan di sisi server (renderToString), seperti uji fondasi.
import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import { id as localeId } from 'date-fns/locale/id';
import { LOCALE_TEKS_INDONESIA } from '../../../components/forms/pemilih/localeTeksIndonesia.js';
import { tanggalKhususKePemilih } from './tanggalKhusus.js';

const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
const vite = await createServer({
  root: AKAR,
  configFile: false,
  envDir: false,
  cacheDir: join(tmpdir(), `vite-uji-hari-${process.pid}`),
  appType: 'custom',
  logLevel: 'silent',
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
  esbuild: { jsx: 'automatic' },
  ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
  resolve: { alias: { src: join(AKAR, 'src') } },
});
after(() => vite.close());

const { default: PemilihTanggal } = await vite.ssrLoadModule('/src/components/forms/pemilih/PemilihTanggal.jsx');

const render = (nilaiInduk) => renderToString(
  createElement(
    LocalizationProvider,
    { dateAdapter: AdapterDateFns, adapterLocale: localeId, localeText: LOCALE_TEKS_INDONESIA },
    createElement(PemilihTanggal, {
      id: 'tanggal_khusus', name: 'tanggal_khusus', required: true, onChange() {},
      value: tanggalKhususKePemilih(nilaiInduk),
    }),
  ),
);
const inputTag = (html) => html.match(/<input[^>]*>/)?.[0] ?? '';
const berGalat = (html) => /class="[^"]*MuiOutlinedInput-root[^"]*Mui-error/.test(html) && /aria-invalid="true"/.test(inputTag(html));

describe('Hari ubah: tanggal khusus tidak sah dari pemilih', () => {
  it('Invalid Date dari pemilih tampil sebagai isian bergalat (bingkai galat MUI), tidak dikosongkan', () => {
    const html = render(new Date('x'));
    assert.ok(berGalat(html), 'isian harus bertanda galat');
  });

  it('kontrol positif: tanggal sah dan kosong tidak bergalat', () => {
    assert.ok(!berGalat(render(new Date(2026, 11, 25))));
    assert.ok(!berGalat(render('2026-12-25')));
    assert.ok(!berGalat(render('')));
    assert.match(inputTag(render('2026-12-25')), /value="25\/12\/2026"/);
  });

  it('string sampah dari API menjadi kosong tanpa galat', () => {
    assert.ok(!berGalat(render('bukan tanggal')));
  });
});
