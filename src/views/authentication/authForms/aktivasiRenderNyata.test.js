// FIT-W putaran 2 (SEDANG 1 dan 2): halaman aktivasi dirender NYATA (react-dom klien + DOM mini, MemoryRouter asli,
// QueryClient/QueryObserver/MutationObserver asli, onlineManager asli). Yang ditiru hanya MUI/ikon (komponen sederhana),
// kolom teks, dan klien HTTP. Dibuktikan: layar sukses tanpa kunci TanStack bertoken, sandi tidak ada di DOM sesudah sukses,
// percobaan luring berakhir seketika (tidak ada POST saat koneksi kembali), dan galat jaringan punya umpan balik sendiri.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../../../utils/ujiDom.js';

const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));
const TOKEN = 'tok-RAHASIA-1234567890abcdef';
const SANDI = 'Sandi-Rahasia9';

const MUI_TIRUAN = `
const React = require('react');
const BOLEH = /^(children|className|role|id|type|onClick|onSubmit|onKeyDown|disabled|name|htmlFor)$|^(data|aria)-/;
const saring = (p) => Object.fromEntries(Object.entries(p).filter(([k]) => BOLEH.test(k)));
const buat = (tag) => function Tiruan({ component, ...p }) {
  const tipe = component ?? tag;
  if (tipe === 'form' && typeof p.onSubmit === 'function') globalThis.__form = p.onSubmit;
  return React.createElement(tipe, { ...saring(p), 'data-tag': tipe }, p.children, p.action);
};
module.exports = {
  Alert: buat('div'), Box: buat('div'), Typography: buat('span'), Button: buat('button'), Stack: buat('div'),
  InputAdornment: buat('span'), IconButton: buat('button'), CircularProgress: buat('span'),
};
`;
const IKON_TIRUAN = `
const React = require('react');
const ikon = (nama) => (p) => React.createElement('svg', { 'data-ikon': nama, 'aria-hidden': p['aria-hidden'] });
module.exports = { Visibility: ikon('Visibility'), VisibilityOff: ikon('VisibilityOff') };
`;
// Catatan: modul default-export ditulis `module.exports = komponen` (esbuild memperlakukan pengimpor sebagai ESM mode node).
// Kolom teks tiruan: nilai ditulis ke atribut data-value (terlihat di DOM) dan penangannya dicatat agar uji dapat mengetik.
const KOLOM_TIRUAN = `
const React = require('react');
module.exports = function CustomTextField(p) {
  (globalThis.__kolom ||= {})[p.name || 'email'] = p;
  return React.createElement('div', { 'data-field': p.name || 'email', 'data-value': p.value ?? '', 'data-type': p.type }, p.InputProps?.endAdornment);
};
`;
const LABEL_TIRUAN = `
const React = require('react');
module.exports = (p) => React.createElement('label', { htmlFor: p.htmlFor }, p.children);
`;
const ALERT_TIRUAN = `
const React = require('react');
module.exports = (p) => React.createElement('div', { role: 'alert', 'data-alert': 'otomatis' }, p.children);
`;
const AXIOS_TIRUAN = `
module.exports = {
  get: (...a) => globalThis.__klien.get(...a),
  post: (...a) => globalThis.__klien.post(...a),
};
`;

const plugin = {
  name: 'tiruan-aktivasi',
  setup(b) {
    const peta = [
      [/^@mui\/material$/, MUI_TIRUAN], [/^@mui\/icons-material$/, IKON_TIRUAN],
      [/theme-elements\/CustomTextField$/, KOLOM_TIRUAN], [/theme-elements\/CustomFormLabel$/, LABEL_TIRUAN],
      [/alerts\/AlertOtomatis$/, ALERT_TIRUAN], [/(^|\/)axiosInstance(\.js)?$/, AXIOS_TIRUAN],
    ];
    peta.forEach(([pola], i) => b.onResolve({ filter: pola }, () => ({ path: String(i), namespace: 'tiruan-akt' })));
    b.onLoad({ filter: /.*/, namespace: 'tiruan-akt' }, (arg) => ({ contents: peta[Number(arg.path)][1], loader: 'js', resolveDir: AKAR_SRC }));
  },
};

let m;
before(async () => {
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-aktivasi-')), 'bundel.cjs');
  await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { MemoryRouter, Routes, Route } from 'react-router-dom';
        import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
        import AuthActivation from 'src/views/authentication/authForms/AuthActivation.jsx';
        export { React, createRoot, MemoryRouter, Routes, Route, QueryClient, QueryClientProvider, onlineManager, AuthActivation };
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
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"DEV":false}' },
    plugins: [plugin],
  });
  m = createRequire(import.meta.url)(keluar);
});

let dom;
let root;
let qc;
let posts;
let gets;
let luring;
let percobaan; // semua panggilan klien, termasuk yang gagal (percobaan ulang ikut terhitung)
beforeEach(() => {
  dom = pasangDomUji();
  root = m.createRoot(dom.akar);
  qc = new m.QueryClient();
  posts = [];
  gets = [];
  luring = false;
  percobaan = { get: 0, post: 0 };
  globalThis.__kolom = {};
  globalThis.__form = null;
  m.onlineManager.setOnline(true);
  const putus = () => Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK', config: { url: `/api/v1/aktivasi/${TOKEN}` } });
  globalThis.__klien = {
    get: async (url) => {
      percobaan.get += 1;
      if (luring) throw putus();
      gets.push(url);
      return { data: globalThis.__jawabanGet ?? { email: 'wali@contoh.test', userId: 3, is_activated: false } };
    },
    post: async (url, badan) => {
      percobaan.post += 1;
      if (luring) throw putus();
      posts.push({ url, badan });
      return { data: { ok: true } };
    },
  };
  globalThis.__jawabanGet = undefined;
});
afterEach(() => {
  try { root.unmount(); } catch { /* sudah dilepas */ }
  qc.clear();
  m.onlineManager.setOnline(true);
  dom.lepas();
});
after(() => { delete globalThis.__klien; delete globalThis.__kolom; delete globalThis.__form; delete globalThis.__jawabanGet; });

// `tunggu` hanya jendela tenang untuk asersi "tidak terjadi apa-apa". Hasil yang ditunggu memakai `sampai`: berbasis kondisi
// dengan batas waktu, sehingga mesin sibuk tidak menggagalkan uji dan kondisi yang tidak pernah tercapai tetap gagal.
const tunggu = (ms = 30) => new Promise((r) => { setTimeout(r, ms); });
const BATAS_TUNGGU_MS = 10_000;
const sampai = async (kondisi, keterangan) => {
  const akhir = Date.now() + BATAS_TUNGGU_MS;
  while (!kondisi() && Date.now() < akhir) await tunggu(5);
  assert.ok(kondisi(), `kondisi tidak tercapai dalam ${BATAS_TUNGGU_MS} ms: ${keterangan}`);
};
const pohon = (jalur = `/aktivasi/${TOKEN}`) => m.React.createElement(
  m.QueryClientProvider, { client: qc },
  m.React.createElement(
    m.MemoryRouter, { initialEntries: [jalur] },
    m.React.createElement(m.Routes, null, m.React.createElement(m.Route, {
      path: '/aktivasi/:token',
      element: m.React.createElement(m.AuthActivation, { title: 'Aktivasi Akun', subtext: null }),
    })),
  ),
);
// Tampilan memuat tidak berteks, jadi teks pertama berarti formulir, galat, atau layar sukses sudah terpasang.
const pasang = async (jalur) => { root.render(pohon(jalur)); await sampai(() => teks() !== '', 'halaman selesai memuat'); await tunggu(); if (process.env.DBG) console.log('DOM:', dom.akar.childNodes.length, dom.akar.textContent, JSON.stringify(Object.keys(globalThis.__kolom)), qc.getQueryCache().findAll().map((q) => [q.state.status, String(q.state.error?.message), q.state.error?.stack?.slice(0, 300)])); };
const nilaiKolom = (nama) => dom.akar.querySelectorAll('[data-field]').find((el) => el.getAttribute('data-field') === nama)?.getAttribute('data-value');
const ketik = async (nama, nilai) => { globalThis.__kolom[nama].onChange({ target: { value: nilai } }); await sampai(() => nilaiKolom(nama) === nilai, `isian ${nama} dirender`); };
const kirim = async () => { globalThis.__form({ preventDefault() {} }); await tunggu(); };
const teks = () => dom.akar.textContent;
const nilaiDom = () => dom.akar.querySelectorAll('[data-value]').map((el) => el.getAttribute('data-value'));
const semuaKunci = () => qc.getQueryCache().findAll().map((q) => JSON.stringify(q.queryKey));
const isiFormulir = async () => { await ketik('password', SANDI); await ketik('confPassword', SANDI); };

describe('aktivasi dirender nyata: sukses', () => {
  it('kontrol positif: formulir memuat email dari validasi, kueri bertoken hidup selama formulir terpasang', async () => {
    await pasang();
    assert.deepEqual(nilaiDom().sort(), ['', '', 'wali@contoh.test'].sort());
    assert.equal(semuaKunci().length, 1);
    assert.ok(semuaKunci()[0].includes(TOKEN));
    assert.equal(gets.length, 1);
  });

  it('sesudah sukses: layar sukses, cache kosong sesudah jeda GC, tidak ada mutasi, sandi dan email tidak ada di DOM', async () => {
    await pasang();
    await isiFormulir();
    assert.ok(nilaiDom().includes(SANDI), 'kontrol: sandi terlihat di DOM selama mengetik');
    await kirim();
    await sampai(() => /Akun sudah aktif/.test(teks()), 'layar sukses');
    await sampai(() => semuaKunci().length === 0 && qc.getMutationCache().getAll().length === 0, 'cache dibersihkan');
    assert.equal(posts.length, 1);
    assert.deepEqual(posts[0].badan, { userId: 3, password: SANDI, token: TOKEN });
    assert.match(teks(), /Akun sudah aktif/);
    assert.deepEqual(semuaKunci(), [], 'tidak ada kunci TanStack bertoken (dan tidak ada email) pada layar sukses');
    assert.equal(qc.getMutationCache().getAll().length, 0, 'tidak ada variabel mutasi (token dan sandi) tersisa');
    assert.deepEqual(dom.akar.querySelectorAll('[data-field]'), [], 'formulir dilepas: tidak ada kolom sandi');
    assert.ok(!dom.akar.textContent.includes(SANDI) && !nilaiDom().includes(SANDI));
    assert.equal(gets.length, 1, 'tidak ada GET ulang');
    await tunggu(60);
    assert.deepEqual(semuaKunci(), [], 'tetap kosong sesudah jeda GC berikutnya');
    assert.equal(gets.length, 1);
  });

  it('tautan yang sudah pernah dipakai: layar sukses, kueri bertoken dilepas, tanpa formulir', async () => {
    globalThis.__jawabanGet = { email: 'wali@contoh.test', userId: 3, is_activated: true };
    await pasang();
    await sampai(() => semuaKunci().length === 0, 'kueri bertoken dilepas');
    assert.match(teks(), /Akun sudah aktif/);
    assert.deepEqual(semuaKunci(), []);
    assert.deepEqual(dom.akar.querySelectorAll('[data-field]'), []);
  });
});

describe('aktivasi dirender nyata: luring', () => {
  it('kirim saat luring berakhir seketika dengan pesan jaringan; sesudah halaman dilepas tidak ada mutasi tersisa dan koneksi kembali tidak mengirim', async () => {
    await pasang();
    await isiFormulir();
    m.onlineManager.setOnline(false);
    luring = true;
    await kirim();
    await sampai(() => /Tidak dapat terhubung/.test(teks()), 'umpan balik jaringan selagi masih luring');
    assert.match(teks(), /Tidak dapat terhubung\. Periksa koneksi lalu coba lagi\./, 'umpan balik langsung, bukan menunggu');
    assert.equal(percobaan.post, 1, 'tanpa percobaan ulang');
    assert.equal(posts.length, 0);
    root.unmount();
    await sampai(() => semuaKunci().length === 0 && qc.getMutationCache().getAll().length === 0, 'cache dibersihkan');
    assert.equal(qc.getMutationCache().getAll().length, 0, 'variabel (token, sandi) dibuang');
    assert.deepEqual(semuaKunci(), []);
    luring = false;
    m.onlineManager.setOnline(true);
    await tunggu(60);
    assert.equal(posts.length, 0, 'koneksi kembali tidak mengirim aktivasi atas nama pengguna yang sudah pergi');
  });

  it('validasi GET saat luring: pesan jaringan dengan tombol coba lagi (bukan pesan tautan kedaluwarsa); tombol memuat ulang sesudah daring', async () => {
    m.onlineManager.setOnline(false);
    luring = true;
    await pasang();
    assert.match(teks(), /Tidak dapat terhubung\. Periksa koneksi lalu coba lagi\./);
    assert.equal(percobaan.get, 1, 'tanpa percobaan ulang');
    assert.doesNotMatch(teks(), /tidak valid atau sudah kadaluarsa/);
    const tombol = dom.akar.querySelectorAll('[data-tag="button"]').find((b) => b.textContent === 'Coba lagi');
    assert.ok(tombol, 'tombol Coba lagi');
    assert.deepEqual(dom.akar.querySelectorAll('[data-field]'), [], 'formulir tidak tampil dengan email kosong');
    luring = false;
    m.onlineManager.setOnline(true);
    tombol.klik();
    await sampai(() => dom.akar.querySelectorAll('[data-field]').length > 0, 'formulir sesudah coba lagi');
    assert.deepEqual(dom.akar.querySelectorAll('[data-field]').map((el) => el.getAttribute('data-field')), ['email', 'password', 'confPassword']);
    assert.equal(gets.length, 1);
  });
});

describe('aktivasi dirender nyata: galat dan aksesibilitas', () => {
  it('tautan ditolak server (404): pesan server, tanpa tombol coba lagi', async () => {
    globalThis.__klien.get = async () => { percobaan.get += 1; throw Object.assign(new Error('x'), { isAxiosError: true, response: { status: 404, data: { msg: 'Link aktivasi tidak ditemukan.' } } }); };
    await pasang();
    assert.match(teks(), /Link aktivasi tidak ditemukan\./);
    assert.equal(percobaan.get, 1, 'tanpa percobaan ulang');
    assert.equal(dom.akar.querySelectorAll('[data-tag="button"]').filter((b) => b.textContent === 'Coba lagi').length, 0);
  });

  it('token tidak sah (segmen titik): pesan tautan, tanpa GET', async () => {
    await pasang('/aktivasi/..');
    assert.match(teks(), /tidak valid atau sudah kadaluarsa/);
    assert.equal(gets.length, 0);
  });

  it('tombol mata bernama dan berganti nama; ikonnya aria-hidden', async () => {
    await pasang();
    const mata = () => dom.akar.querySelectorAll('[data-tag="button"]').find((b) => /sandi$/.test(b.getAttribute('aria-label') ?? ''));
    assert.equal(mata().getAttribute('aria-label'), 'Tampilkan sandi');
    mata().klik();
    await sampai(() => mata()?.getAttribute('aria-label') === 'Sembunyikan sandi', 'nama tombol berganti');
    assert.equal(mata().getAttribute('aria-label'), 'Sembunyikan sandi');
    assert.ok(dom.akar.querySelectorAll('[data-ikon]').every((i) => i.getAttribute('aria-hidden') === 'true'));
  });
});
