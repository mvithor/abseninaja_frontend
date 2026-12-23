// Render NYATA (react-dom klien + DOM mini dari utils/ujiDom.js) daftar menu sidebar: NavCollapse, NavItem, NavGroup, dan
// pemulihan fokus. Yang ditiru hanya MUI dan ikon (komponen sederhana; `styled` menghasilkan komponen BARU di setiap
// panggilan seperti emotion, jadi komponen gaya yang dibuat di dalam render akan memasang ulang node dan uji ini gagal).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../../../../utils/ujiDom.js';
import { pilihTargetFokus } from './fokusMenu.js';

const AKAR_SRC = fileURLToPath(new URL('../../../../', import.meta.url));

const MUI_TIRUAN = `
const React = require('react');
const BOLEH = /^(children|className|role|tabIndex|id|href|target|onClick|onKeyDown|to)$|^(data|aria)-/;
const saring = (props, teks) => Object.fromEntries(Object.entries(props).filter(([k]) => BOLEH.test(k) && !(teks && k === 'to')));
const buat = (tagBawaan) => {
  const K = React.forwardRef(function Tiruan({ component, ...props }, ref) {
    const tipe = component ?? tagBawaan;
    return React.createElement(tipe, { ...saring(props, typeof tipe === 'string'), ref });
  });
  K.tagBawaan = tagBawaan;
  return K;
};
const styled = (Dasar) => () => {
  // Komponen baru di setiap pemanggilan, seperti emotion.
  const S = buat(Dasar.tagBawaan ?? 'div');
  return S;
};
const Collapse = ({ in: buka, children }) => (buka ? React.createElement('div', { 'data-collapse': '' }, children) : null);
const tema = { palette: { primary: { main: '#00f', light: '#ccf', contrastText: '#fff' }, text: { secondary: '#555' } }, typography: { overline: {} }, spacing: (n) => n * 8 };
module.exports = {
  styled, Collapse, useTheme: () => tema,
  Box: buat('div'), List: buat('ul'), ListItem: buat('li'), ListSubheader: buat('li'),
  ListItemIcon: buat('span'), ListItemText: buat('span'), Chip: buat('span'), Typography: buat('span'),
};
`;
const IKON_TIRUAN = `
const React = require('react');
const Ikon = (props) => React.createElement('svg', { 'aria-hidden': props['aria-hidden'], 'data-ikon': '' });
// Nama ikon apa pun menghasilkan komponen yang sama. Proksi dipasang sebagai prototipe supaya interop impor esbuild menemukannya.
const proksi = new Proxy(Function.prototype, { get: (sasaran, k) => (typeof k !== 'string' || k in sasaran || k === '__esModule' ? sasaran[k] : Ikon) });
module.exports = Object.setPrototypeOf(function ikon() {}, proksi);
`;

const wajib = createRequire(import.meta.url);

// React dan React DOM dimuat dari node_modules (bukan dibundel): `act` memakai `module.require('timers')`; di dalam bundel
// esbuild jalur itu tidak ada dan React jatuh ke MessageChannel yang menahan proses Node tetap hidup setelah uji selesai.
const REACT_ASLI = /^(react|react-dom|scheduler)(\/.*)?$/;

const plugin = {
  name: 'tiruan-menu',
  setup(b) {
    b.onResolve({ filter: REACT_ASLI }, (arg) => ({ path: wajib.resolve(arg.path), external: true }));
    b.onResolve({ filter: /^@mui\/material$/ }, () => ({ path: 'mui', namespace: 'tiruan' }));
    b.onResolve({ filter: /^@tabler\/icons-react$/ }, () => ({ path: 'ikon', namespace: 'tiruan' }));
    b.onLoad({ filter: /.*/, namespace: 'tiruan' }, (arg) => ({
      contents: arg.path === 'mui' ? MUI_TIRUAN : IKON_TIRUAN, loader: 'js', resolveDir: AKAR_SRC,
    }));
  },
};

let m;
before(async () => {
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-menu-')), 'bundel.cjs');
  await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, useLocation } from 'react-router-dom';
        import { Provider } from 'react-redux';
        import { configureStore } from '@reduxjs/toolkit';
        import DaftarMenuSidebar from 'src/layouts/full/vertical/sidebar/DaftarMenuSidebar.jsx';
        const { act } = React;
        export { React, act, createRoot, MemoryRouter, useLocation, Provider, configureStore, DaftarMenuSidebar };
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
    define: { 'process.env.NODE_ENV': '"development"' },
    plugins: [plugin],
  });
  m = wajib(keluar);
});

let dom;
let root;
let toko;
let actSebelum;
// Setiap uji memasang DOM mini baru dan root baru; afterEach melepas root (di dalam act, efek pembersihannya berjalan)
// SEBELUM DOM dilepas, lalu memulihkan globals ke keadaan sebelum uji.
beforeEach(() => {
  actSebelum = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom = pasangDomUji();
  root = m.createRoot(dom.akar);
  toko = m.configureStore({ reducer: { customizer: (s = { borderRadius: 7 }) => s } });
});
afterEach(async () => {
  await m.act(async () => { root.unmount(); });
  dom.lepas();
  dom = null;
  root = null;
  toko = null;
  if (actSebelum === undefined) delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  else globalThis.IS_REACT_ACT_ENVIRONMENT = actSebelum;
});

// Aksi pengguna (klik, tombol, fokus) dijalankan di dalam `act`: pembaruan dan efek yang dipicunya sudah selesai ketika
// janji ini selesai, tanpa menebak lama render. Tidak ada jeda waktu.
const aksi = (fn) => m.act(async () => { fn(); });
// Ikon item: svg yang meneruskan aria-hidden dari komponen menu, supaya uji dapat memeriksanya.
const IKON = (props) => m.React.createElement('svg', { 'aria-hidden': props['aria-hidden'], 'data-ikon': '' });

const tautan = (id, title, href) => ({ id, title, href, icon: IKON });
const grup = (id, title, children) => ({ id, title, href: '', icon: IKON, children });
const subjudul = (subheader) => ({ navlabel: true, subheader });

const A = tautan('a', 'Data Guru', '/dashboard/admin-sekolah/pegawai/guru');
const B = tautan('b', 'Kategori Pegawai', '/dashboard/admin-sekolah/kategori-pegawai');
const P = tautan('p', 'Pengaturan Presensi Pegawai', '/dashboard/admin-sekolah/presensi-pegawai');
const RINGKASAN = tautan('r', 'Ringkasan', '/dashboard/admin-sekolah');
const LAIN = tautan('l', 'Lain', '/dashboard/admin-sekolah/lain');

/** Pasang daftar menu di MemoryRouter dengan sedikit pembungkus yang meneruskan pathname seperti SidebarItems. */
const Pembungkus = ({ menuItems, hideMenu = false }) => {
  const { pathname } = m.useLocation();
  return m.React.createElement(m.DaftarMenuSidebar, {
    menuItems, pathDirect: pathname, pathWithoutLastPart: pathname.slice(0, pathname.lastIndexOf('/')), hideMenu, onKlikItem: () => {},
  });
};
const pohon = (menuItems, { awal = '/dashboard/admin-sekolah', hideMenu = false } = {}) => m.React.createElement(
  m.Provider, { store: toko },
  m.React.createElement(m.MemoryRouter, { initialEntries: [awal] }, m.React.createElement(Pembungkus, { menuItems, hideMenu })),
);
const gambar = (menuItems, opsi) => m.act(async () => { root.render(pohon(menuItems, opsi)); });

const cari = (id) => dom.akar.querySelector(`[data-nav-id="${id}"]`);
const idTerlihat = () => dom.akar.querySelectorAll('[data-nav-id]').map((el) => el.getAttribute('data-nav-id'));

describe('NavCollapse dan NavItem: render nyata', () => {
  it('kontrol positif: menu dirender, grup tertutup, klik membuka dan mengisi anak', async () => {
    await gambar([subjudul('Menu'), RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B])]);
    assert.deepEqual(idTerlihat(), ['r', 'g']);
    await aksi(() => cari('g').klik());
    assert.deepEqual(idTerlihat(), ['r', 'g', 'a', 'b']);
    assert.equal(cari('g').getAttribute('aria-expanded'), 'true');
  });

  it('grup yang dibuka manual tetap terbuka dan tautan yang tetap tersedia dipertahankan saat anak bertambah (fitur muncul)', async () => {
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B])]);
    await aksi(() => cari('g').klik());
    const nodeA = cari('a');
    await aksi(() => nodeA.focus());
    assert.equal(dom.dokumen.activeElement, nodeA);
    // /konteks tiba: susunan anak berganti (objek grup dan larik anak baru), rute tetap sama.
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B, P])]);
    assert.equal(cari('g').getAttribute('aria-expanded'), 'true', 'grup tidak boleh menutup');
    assert.deepEqual(idTerlihat(), ['r', 'g', 'a', 'b', 'p']);
    assert.equal(cari('a'), nodeA, 'node tautan yang sama, bukan dipasang ulang');
    assert.equal(dom.dokumen.activeElement, nodeA, 'fokus tidak lepas');
  });

  it('hal yang sama saat anak berkurang (fitur mati) dan tautan lain yang berfokus tetap dipertahankan', async () => {
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B, P])]);
    await aksi(() => cari('g').klik());
    const nodeB = cari('b');
    await aksi(() => nodeB.focus());
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B])]);
    assert.equal(cari('g').getAttribute('aria-expanded'), 'true');
    assert.equal(cari('b'), nodeB);
    assert.equal(dom.dokumen.activeElement, nodeB);
    assert.equal(cari('p'), null);
  });

  it('tautan tingkat atas ikut bertahan ketika menu disusun ulang tanpa perubahan', async () => {
    await gambar([RINGKASAN, LAIN]);
    const nodeR = cari('r');
    await aksi(() => nodeR.focus());
    await gambar([RINGKASAN, LAIN]);
    await gambar([{ ...RINGKASAN }, { ...LAIN }]);
    assert.equal(cari('r'), nodeR);
    assert.equal(dom.dokumen.activeElement, nodeR);
  });

  it('pindah rute tetap mengatur grup: terbuka bila rute adalah anaknya, tertutup saat rute lain', async () => {
    const menu = [RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B])];
    await gambar(menu, { awal: A.href });
    assert.equal(cari('g').getAttribute('aria-expanded'), 'true', 'rute anak membuka grup');
    await aksi(() => cari('r').klik());
    assert.equal(cari('g').getAttribute('aria-expanded'), 'false', 'rute lain menutup grup');
    assert.equal(cari('a'), null);
  });

  it('fitur muncul dan rute sekarang adalah anak yang baru muncul: grup terbuka', async () => {
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B])], { awal: P.href });
    assert.equal(cari('g').getAttribute('aria-expanded'), 'false');
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B, P])], { awal: P.href });
    assert.equal(cari('g').getAttribute('aria-expanded'), 'true');
  });

  it('papan ketik: Enter dan spasi pada header grup membuka dan menutup', async () => {
    await gambar([grup('g', 'Manajemen Pegawai', [A])]);
    await aksi(() => cari('g').tekanTombol('Enter'));
    assert.equal(cari('g').getAttribute('aria-expanded'), 'true');
    await aksi(() => cari('g').tekanTombol(' '));
    assert.equal(cari('g').getAttribute('aria-expanded'), 'false');
  });

  it('sidebar ringkas: nama aksesibel tetap ada pada tautan dan header grup; tampil penuh tidak memakai aria-label', async () => {
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A])], { hideMenu: true });
    assert.equal(cari('r').getAttribute('aria-label'), 'Ringkasan');
    assert.equal(cari('g').getAttribute('aria-label'), 'Manajemen Pegawai');
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A])], { hideMenu: false });
    assert.equal(cari('r').getAttribute('aria-label'), null);
    assert.equal(cari('g').getAttribute('aria-label'), null);
  });

  it('ikon dekoratif (chevron dan ikon item) aria-hidden', async () => {
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A])]);
    // grup tertutup: ikon item (Ringkasan, grup) dan chevron turun
    const tertutup = dom.akar.querySelectorAll('[data-ikon]');
    assert.ok(tertutup.length >= 3, `hanya ${tertutup.length} ikon`);
    tertutup.forEach((el) => assert.equal(el.getAttribute('aria-hidden'), 'true'));
    await aksi(() => cari('g').klik());
    const ikon = dom.akar.querySelectorAll('[data-ikon]');
    // ikon item (Ringkasan, grup, Data Guru) dan chevron grup
    assert.ok(ikon.length >= 4, `hanya ${ikon.length} ikon`);
    ikon.forEach((el) => assert.equal(el.getAttribute('aria-hidden'), 'true'));
  });
});

describe('pemulihan fokus saat item yang berfokus hilang', () => {
  it('tautan tingkat atas yang berfokus hilang: fokus pindah ke tautan sebelumnya', async () => {
    const MURID = tautan('m', 'Murid Perlu Perhatian', '/dashboard/kepala-sekolah/murid-perlu-perhatian');
    const PEG = tautan('k', 'Kehadiran Pegawai', '/dashboard/kepala-sekolah/kehadiran-pegawai');
    const PMB = tautan('pmb', 'PMB', '/dashboard/kepala-sekolah/pmb');
    await gambar([RINGKASAN, MURID, PEG, PMB]);
    await aksi(() => cari('k').focus());
    assert.equal(dom.dokumen.activeElement, cari('k'));
    await gambar([RINGKASAN, MURID, PMB]);
    assert.equal(cari('k'), null);
    assert.equal(dom.dokumen.activeElement, cari('m'), 'fokus pindah ke item sebelumnya yang masih ada');
  });

  it('anak dalam grup yang berfokus hilang: fokus pindah ke tetangga dalam grup', async () => {
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B, P])]);
    await aksi(() => cari('g').klik());
    await aksi(() => cari('p').focus());
    await gambar([RINGKASAN, grup('g', 'Manajemen Pegawai', [A, B])]);
    assert.equal(cari('p'), null);
    assert.equal(dom.dokumen.activeElement, cari('b'));
  });

  it('item pertama hilang: fokus pindah ke item sesudahnya', async () => {
    await gambar([RINGKASAN, LAIN]);
    await aksi(() => cari('r').focus());
    await gambar([LAIN]);
    assert.equal(dom.dokumen.activeElement, cari('l'));
  });

  it('tidak mengambil fokus dari pengguna: fokus di luar menu tidak dipindahkan', async () => {
    const luar = dom.dokumen.createElement('button');
    luar.setAttribute('tabindex', '0');
    dom.dokumen.body.appendChild(luar);
    await gambar([RINGKASAN, LAIN]);
    await aksi(() => cari('l').focus());
    await aksi(() => luar.focus());
    await gambar([RINGKASAN]);
    assert.equal(dom.dokumen.activeElement, luar);
  });

  it('tanpa fokus di menu sebelumnya: tidak ada yang difokuskan', async () => {
    await gambar([RINGKASAN, LAIN]);
    await gambar([RINGKASAN]);
    assert.equal(dom.dokumen.activeElement, dom.dokumen.body);
  });
});

describe('pilihTargetFokus (murni)', () => {
  it('mengutamakan item sebelumnya yang masih ada, lalu sesudahnya, lalu null', () => {
    assert.equal(pilihTargetFokus(['a', 'b', 'c', 'd'], 'c', ['a', 'b', 'd']), 'b');
    assert.equal(pilihTargetFokus(['a', 'b', 'c', 'd'], 'c', ['a', 'd']), 'a');
    assert.equal(pilihTargetFokus(['a', 'b', 'c'], 'a', ['b', 'c']), 'b');
    assert.equal(pilihTargetFokus(['a', 'b'], 'b', []), null);
    assert.equal(pilihTargetFokus(['a', 'b'], 'a', ['a', 'b']), 'a', 'item masih ada: tidak ada yang dipindahkan');
    assert.equal(pilihTargetFokus(['a'], 'x', ['q']), 'q', 'id tak dikenal: item pertama');
    assert.equal(pilihTargetFokus(null, 'a', ['a']), null);
    assert.equal(pilihTargetFokus(['a'], null, ['a']), null);
  });
});

describe('menu tingkat ketiga', () => {
  it('memilih item di grup bersarang meneruskan klik, sehingga laci ponsel tertutup', async () => {
    let diklik = 0;
    const menu = [grup('g', 'Pengaturan', [grup('g2', 'Jam dan kehadiran', [A])])];
    const Isi = () => m.React.createElement(m.DaftarMenuSidebar, {
      menuItems: menu, pathDirect: '', pathWithoutLastPart: '', hideMenu: false, onKlikItem: () => { diklik += 1; },
    });
    await m.act(async () => {
      root.render(m.React.createElement(m.Provider, { store: toko }, m.React.createElement(m.MemoryRouter, null, m.React.createElement(Isi))));
    });
    await aksi(() => cari('g').klik());
    await aksi(() => cari('g2').klik());
    await aksi(() => cari('a').klik());
    assert.equal(diklik, 1);
  });
});
