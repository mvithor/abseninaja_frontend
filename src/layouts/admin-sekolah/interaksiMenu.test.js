// Interaksi menu samping pada komponen ASLI (react-dom klien + DOM mini utils/ujiDom.js): KerangkaAdmin, SidebarAdmin,
// MenuAdmin, PanelCiut, dan JejakHalaman. MUI, ikon, dan sumber data diganti; Portal MUI asli, karena pemasangannya yang
// tertunda memengaruhi fokus panel.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../../utils/ujiDom.js';

const AKAR_SRC = fileURLToPath(new URL('../../', import.meta.url));
const AKAR = '/dashboard/admin-sekolah';
const wajib = createRequire(import.meta.url);

const MUI_TIRUAN = `
const React = require('react');
const Portal = require('@mui/material/Portal').default;
const BOLEH = /^(id|role|aria-|data-|on[A-Z]|type|hidden|tabIndex|href|to)/;
const buat = (tag) => React.forwardRef(({ component, children, ...p }, ref) => React.createElement(
  component ?? tag, { ...Object.fromEntries(Object.entries(p).filter(([k]) => BOLEH.test(k))), ref }, children,
));
const styled = (Dasar, opsi) => () => React.forwardRef(({ children, ...p }, ref) => React.createElement(
  Dasar, { ...Object.fromEntries(Object.entries(p).filter(([k]) => !opsi?.shouldForwardProp || opsi.shouldForwardProp(k))), ref }, children,
));
const Utuh = ({ children }) => children ?? null;
module.exports = {
  Portal, styled,
  Tooltip: ({ title, children }) => React.cloneElement(children, { 'data-tip': title }),
  Drawer: ({ variant, open, children }) => (variant === 'permanent' || open ? React.createElement('div', null, children) : null),
  IconButton: buat('button'), Avatar: buat('div'), Container: buat('main'), Box: buat('div'),
  ThemeProvider: Utuh, CssBaseline: () => null,
  useMediaQuery: (media) => globalThis.__layar(media),
  useTheme: () => ({ direction: 'ltr', palette: { mode: 'light', background: { default: '#fff' } } }),
};
`;
const IKON_TIRUAN = `
const React = require('react');
const Ikon = (p) => React.createElement('svg', { 'data-ikon': '', 'data-panah': p['data-panah'] });
const proksi = new Proxy(Function.prototype, { get: (s, k) => (typeof k !== 'string' || k in s || k === '__esModule' ? s[k] : Ikon) });
module.exports = Object.setPrototypeOf(function ikon() {}, proksi);
`;
const TIRUAN = {
  '^@mui/material$': MUI_TIRUAN,
  '^@mui/material/locale$': 'module.exports = {};',
  '^@tabler/icons-react$': IKON_TIRUAN,
  '^react-helmet$': 'export function Helmet() { return null; }',
  'theme/susunTema\\.js$': 'export const susunTema = () => ({});',
  'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = () => ({ admin: { warna: {} } });',
  'useMenuAdmin\\.js$': 'export default () => globalThis.__menu;',
  'useHitunganIzin\\.js$': 'export default () => ({ "/dashboard/admin-sekolah/perizinan-siswa": 2 });',
  'useGenerasiSesi$': 'export default () => 0;',
  'BilahAtasAdmin\\.jsx$': 'export default () => null;',
};
const plugin = {
  name: 'tiruan-interaksi',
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
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-interaksi-menu-')), 'bundel.cjs');
  await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, useNavigate } from 'react-router-dom';
        import { Provider } from 'react-redux';
        import { configureStore } from '@reduxjs/toolkit';
        import customizer, { toggleSidebar, toggleMobileSidebar } from 'src/store/customizer/CustomizerSlice';
        import KerangkaAdmin from 'src/layouts/admin-sekolah/KerangkaAdmin.jsx';
        import data from 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx';
        import { susunMenuPortal } from 'src/layouts/full/vertical/sidebar/menuSekolah.js';
        const { act } = React;
        export {
          React, act, createRoot, MemoryRouter, useNavigate, Provider, configureStore, customizer, toggleSidebar,
          toggleMobileSidebar, KerangkaAdmin, data, susunMenuPortal,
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
let toko;
let pindah;
let actSebelum;
let desktop;

beforeEach(() => {
  actSebelum = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom = pasangDomUji();
  globalThis.window.innerHeight = 900;
  desktop = true;
  globalThis.__layar = (media) => (media.includes('min-width') ? desktop : media.includes('max-width') ? !desktop : false);
  globalThis.__menu = m.susunMenuPortal('admin-sekolah', m.data, {
    fiturEnabledMap: { jurusan_kompetensi: true }, fiturAktif: ['presensi_pegawai'],
  });
  root = m.createRoot(dom.akar);
  toko = m.configureStore({ reducer: { customizer: m.customizer, user: (s = { name: 'Uji', role: 'admin sekolah' }) => s } });
});
afterEach(async () => {
  await m.act(async () => { root.unmount(); });
  dom.lepas();
  delete globalThis.__layar;
  delete globalThis.__menu;
  if (actSebelum === undefined) delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  else globalThis.IS_REACT_ACT_ENVIRONMENT = actSebelum;
});

const aksi = (fn) => m.act(async () => { fn(); });
const tunggu = (ms) => m.act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const Penjelajah = () => {
  pindah = m.useNavigate();
  return null;
};
const pasangAlamat = (alamat) => {
  const h = m.React.createElement;
  return aksi(() => root.render(h(m.Provider, { store: toko }, h(m.MemoryRouter, { initialEntries: [alamat] },
    h(m.KerangkaAdmin, { halaman: h(Penjelajah) })))));
};
const pasang = (jalur) => pasangAlamat(`${AKAR}${jalur}`);
const ke = (jalur) => aksi(() => pindah(`${AKAR}${jalur}`));

const rata = (menu) => menu.flatMap((i) => (i.subheader ? [] : [i, ...rata(i.children ?? [])]));
/** Elemen menu samping milik simpul berjudul `judul` (yang pertama). */
const butir = (judul) => {
  const simpul = rata(globalThis.__menu).find((i) => i.title === judul);
  return dom.dokumen.body.querySelector(`[data-nav-id="${simpul.id}"]`);
};
const tekan = async (tombol) => {
  let peristiwa;
  await aksi(() => { peristiwa = dom.dokumen.activeElement.tekanTombol(tombol); });
  return peristiwa;
};
const fokus = () => dom.dokumen.activeElement;
const buka = (judul) => butir(judul).getAttribute('aria-expanded') === 'true';
const jejak = () => dom.dokumen.body.querySelector('[aria-label="Jejak halaman"]');
const tombolJejak = (teks) => jejak().querySelectorAll('button').find((el) => el.textContent === teks);
const panel = () => dom.dokumen.body.querySelector('[data-panel-menu]');
const butirPanel = (judul) => panel().querySelectorAll('a').find((el) => el.textContent.startsWith(judul));

describe('menu lebar: akordeon dan papan ketik', () => {
  it('satu induk tingkat pertama terbuka', async () => {
    await pasang('/waktu');
    assert.ok(buka('Pengaturan') && buka('Jam dan kehadiran'));
    await aksi(() => butir('Murid').klik());
    assert.ok(buka('Murid'));
    assert.ok(!buka('Pengaturan'));
  });

  it('kanan membuka lalu masuk, kiri ke induk lalu menutup, atas, bawah, Home, End', async () => {
    await pasang('');
    await aksi(() => butir('Murid').focus());
    await tekan('ArrowRight');
    assert.ok(buka('Murid'));
    assert.equal(fokus(), butir('Murid'));
    await tekan('ArrowRight');
    assert.equal(fokus(), butir('Daftar murid'));
    await tekan('ArrowDown');
    assert.equal(fokus(), butir('Wali murid'));
    await tekan('ArrowUp');
    assert.equal(fokus(), butir('Daftar murid'));
    await tekan('ArrowLeft');
    assert.equal(fokus(), butir('Murid'));
    await tekan('ArrowLeft');
    assert.ok(!buka('Murid'));
    await tekan('Home');
    assert.equal(fokus(), butir('Dashboard'));
    await tekan('End');
    assert.equal(fokus(), butir('Pengaturan'));
  });
});

describe('jejak halaman membuka induk di menu', () => {
  it('induk tingkat 2 saat induk tingkat 1 tertutup: akordeon tetap dan fokus sampai di menu', async () => {
    await pasang('/waktu');
    await aksi(() => butir('Murid').klik());
    await aksi(() => tombolJejak('Jam dan kehadiran').klik());
    assert.ok(buka('Pengaturan') && buka('Jam dan kehadiran'));
    assert.ok(!buka('Murid'), 'saudaranya ditutup');
    assert.equal(fokus(), butir('Jam dan kehadiran'));
  });

  it('di laci: klik induk membuka laci dan memfokuskan induknya, sekali saja', async () => {
    desktop = false;
    await pasang('/waktu');
    assert.equal(dom.dokumen.body.querySelector('[aria-label="Menu admin sekolah"]'), null);
    await aksi(() => tombolJejak('Jam dan kehadiran').klik());
    assert.equal(toko.getState().customizer.isMobileSidebar, true);
    assert.equal(fokus(), butir('Jam dan kehadiran'));
    await aksi(() => toko.dispatch(m.toggleMobileSidebar()));
    await aksi(() => toko.dispatch(m.toggleMobileSidebar()));
    assert.notEqual(fokus(), butir('Jam dan kehadiran'), 'permintaan lama tidak diulang');
  });
});

describe('halaman aktif digulir ke tampilan', () => {
  it('pindah ke halaman di induk yang tertutup: digulir sesudah induknya terbuka', async () => {
    await pasang('');
    dom.dokumen.digulir.length = 0;
    await ke('/notifikasi-template');
    const terlihat = dom.dokumen.digulir.filter((g) => !g.tersembunyi).map((g) => g.elemen);
    assert.deepEqual(terlihat, [butir('Template aplikasi')]);
  });

  it('menutup dan membuka induk sesudahnya tidak menggulir lagi', async () => {
    await pasang('/notifikasi-template');
    dom.dokumen.digulir.length = 0;
    await aksi(() => butir('Murid').klik());
    await aksi(() => butir('Pengaturan').klik());
    assert.deepEqual(dom.dokumen.digulir, []);
  });
});

describe('menu ciut: panel melayang', () => {
  const ciutkan = () => aksi(() => toko.dispatch(m.toggleSidebar()));
  const bukaPanel = async (judul) => {
    await aksi(() => butir(judul).focus());
    await tekan('ArrowRight');
  };
  const arahkan = async (judul) => {
    await aksi(() => butir(judul).kirim({ type: 'mouseover', bubbles: true, relatedTarget: null }));
    await tunggu(200);
  };

  it('dibuka dengan papan ketik: fokus masuk, Escape dan Kiri kembali ke induk', async () => {
    await pasang('');
    await ciutkan();
    for (const tombol of ['Escape', 'ArrowLeft']) {
      await bukaPanel('Perizinan');
      assert.equal(fokus(), butirPanel('Izin murid'), tombol);
      await tekan('ArrowDown');
      assert.equal(fokus(), butirPanel('Izin pegawai'));
      await tekan(tombol);
      assert.equal(panel(), null);
      assert.equal(fokus(), butir('Perizinan'));
    }
  });

  it('Tab: fokus sudah di induk sebelum aksi bawaan, dan aksi bawaan tidak dicegah', async () => {
    await pasang('');
    await ciutkan();
    await bukaPanel('Perizinan');
    const peristiwa = await tekan('Tab');
    assert.equal(peristiwa.defaultPrevented, false);
    assert.equal(fokus(), butir('Perizinan'));
    assert.equal(panel(), null);
  });

  it('dibuka dengan kursor: Escape menutup tanpa merampas fokus', async () => {
    await pasang('');
    await ciutkan();
    await aksi(() => butir('Dashboard').focus());
    await arahkan('Murid');
    assert.ok(panel());
    await tekan('Escape');
    assert.equal(panel(), null);
    assert.equal(fokus(), butir('Dashboard'));
  });

  it('Escape yang sudah ditangani pihak lain diabaikan', async () => {
    await pasang('');
    await ciutkan();
    await arahkan('Murid');
    await aksi(() => dom.dokumen.body.kirim({ type: 'keydown', key: 'Escape', bubbles: true, defaultPrevented: true }));
    assert.ok(panel());
  });

  it('subhalaman menandai menu pemiliknya "true", halamannya sendiri "page"', async () => {
    for (const [jalur, nilai] of [['/siswa/edit/1', 'true'], ['/siswa', 'page']]) {
      await pasang(jalur);
      if (!toko.getState().customizer.isCollapse) await ciutkan();
      await bukaPanel('Murid');
      assert.equal(butirPanel('Daftar murid').getAttribute('aria-current'), nilai, jalur);
      await tekan('Escape');
      await aksi(() => root.render(null));
    }
  });

  it('tooltip diredam selama panel terbuka', async () => {
    await pasang('');
    await ciutkan();
    const pembungkus = () => butir('Dashboard').parentNode;
    await aksi(() => butir('Dashboard').focus());
    assert.equal(pembungkus().getAttribute('data-tip'), 'Dashboard');
    await arahkan('Murid');
    assert.equal(pembungkus().getAttribute('data-tip'), '');
  });

  it('jejak halaman saat ciut membuka panel induk teratas', async () => {
    await pasang('/waktu');
    await ciutkan();
    await aksi(() => tombolJejak('Jam dan kehadiran').klik());
    assert.equal(fokus(), butirPanel('Identitas sekolah'));
  });
});

describe('halaman akun di dalam kerangka admin', () => {
  it('menu samping tampil, jejak menyebut halamannya, tanpa menu yang disorot', async () => {
    await pasangAlamat('/akun/ganti-password');
    assert.ok(dom.dokumen.body.querySelector('[aria-label="Menu admin sekolah"]'));
    assert.equal(jejak().textContent, 'Ganti Password');
    assert.equal(jejak().querySelector('b').getAttribute('aria-current'), 'page');
    assert.equal(dom.dokumen.body.querySelector('[aria-label="Menu admin sekolah"]').querySelector('[aria-current]'), null);
    assert.ok(!buka('Pengaturan'));
  });

  it('dari halaman akun menu membawa kembali ke portal dengan jejaknya', async () => {
    await pasangAlamat('/akun/ganti-password');
    await ke('/waktu');
    assert.equal(jejak().querySelector('b').textContent, 'Waktu');
  });
});
