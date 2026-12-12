// Navigasi NYATA halaman Kinerja Guru: React DOM klien + DOM mini (utils/ujiDom.js), router memori, QueryClient, penyimpan
// Redux dan reducer pengguna nyata. Yang ditiru hanya MUI, ikon, pemilih tanggal, helmet, dan klien HTTP.
// Membuktikan jaring pengaman utama: halaman Kinerja Guru dilepas (POP, pengalihan 403, pindah portal) membuang cache, jadi
// kembali selalu memakai GET baru walau persona Redux masih lama. Pindah tab di dalam halaman tidak membersihkan.
import { Buffer } from 'node:buffer';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../../../utils/ujiDom.js';

const AKAR_SRC = fileURLToPath(new URL('../../..', import.meta.url));

// Komponen tiruan: setiap nama menghasilkan elemen yang menampilkan anak dan atribut dasar. Dialog dan popover tertutup
// tidak menampilkan apa pun.
const MUI_TIRUAN = `
const React = require('react');
const BOLEH = /^(id|role|hidden|tabIndex|href)$|^(data|aria)-/;
const gudang = new Map();
const buat = (nama) => {
  if (!gudang.has(nama)) {
    const K = React.forwardRef(function Tiruan(props, ref) {
      if ((nama === 'Popover' || nama === 'Dialog' || nama === 'Menu') && !props.open) return null;
      const atribut = Object.fromEntries(Object.entries(props).filter(([k]) => BOLEH.test(k)));
      const tipe = typeof props.component === 'string' ? props.component : 'div';
      if (tipe === 'img') return React.createElement('img', { ...atribut, ref });
      return React.createElement(tipe, { ...atribut, 'data-mui': nama, ref }, props.children, typeof props.label === 'string' ? props.label : null);
    });
    K.displayName = nama;
    gudang.set(nama, K);
  }
  return gudang.get(nama);
};
const proksi = new Proxy(Function.prototype, {
  get: (sasaran, kunci) => {
    if (typeof kunci !== 'string' || kunci in sasaran) return sasaran[kunci];
    if (kunci === 'styled') return () => () => buat('Styled');
    if (kunci === 'useTheme') return () => ({ palette: {}, shadows: [] });
    if (kunci === '__esModule') return undefined;
    return buat(kunci);
  },
});
const modul = function modul() {};
Object.setPrototypeOf(modul, proksi);
module.exports = modul;
`;
const HELMET_TIRUAN = 'exports.Helmet = function Helmet() { return null; };';
const KLIEN_TIRUAN = `export default {
  get: (...a) => globalThis.__klien.get(...a),
  post: (...a) => globalThis.__klien.post(...a),
};`;

const plugin = {
  name: 'tiruan-navigasi',
  setup(b) {
    b.onResolve({ filter: /^(@mui\/|@tabler\/)/ }, () => ({ path: 'mui', namespace: 'tiruan' }));
    b.onResolve({ filter: /^react-helmet$/ }, () => ({ path: 'helmet', namespace: 'tiruan' }));
    b.onResolve({ filter: /(^|\/)axiosInstance(\.js)?$/ }, () => ({ path: 'klien', namespace: 'tiruan' }));
    b.onLoad({ filter: /.*/, namespace: 'tiruan' }, (arg) => ({
      contents: { mui: MUI_TIRUAN, helmet: HELMET_TIRUAN, klien: KLIEN_TIRUAN }[arg.path],
      loader: 'js',
      resolveDir: AKAR_SRC,
    }));
  },
};

let m;
before(async () => {
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-navigasi-')), 'bundel.cjs');
  await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { createMemoryRouter, RouterProvider, useNavigate } from 'react-router-dom';
        import { Provider } from 'react-redux';
        import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
        import { configureStore } from '@reduxjs/toolkit';
        import userReducer, { setUser, setDaftarPersona, clearUser } from 'src/store/apps/user/userSlice.js';
        import KinerjaGuruPage from 'src/views/apps/kepala-sekolah/KinerjaGuruPage.jsx';
        import Forbidden from 'src/views/authentication/Forbidden.jsx';
        import { useArahkanBilaTerlarang } from 'src/apps/kepala-sekolah/usePenggunaKepsek.js';
        import { ambilRingkasan, kunciRingkasan } from 'src/apps/kepala-sekolah/apiKepalaSekolah.js';
        import axiosInstance from 'src/utils/axiosInstance';
        import { pasangPembersihCacheSesi } from 'src/utils/cacheSesi.js';
        import { pasangPenjagaKinerjaGuru } from 'src/apps/kepala-sekolah/penjagaKinerjaGuru.js';
        import { akhiriSesiDashboardKepala } from 'src/apps/kepala-sekolah/tenggat.js';
        import { adalahKunciKinerja } from 'src/apps/kepala-sekolah/apiKinerjaGuru.js';
        import { penyimpanTenggat } from 'src/apps/kepala-sekolah/tenggat.js';

        // Stub Ringkasan (DK-A): satu GET dan pengalihan 403 yang sama dengan halaman kepala lain.
        const Ringkasan = () => {
          const q = useQuery({ queryKey: kunciRingkasan(7), queryFn: ({ signal }) => ambilRingkasan(axiosInstance, signal), retry: false });
          useArahkanBilaTerlarang(q.error);
          return React.createElement('div', null, 'Ringkasan');
        };
        const Portal = ({ nama }) => React.createElement('div', null, nama);
        export {
          React, createRoot, createMemoryRouter, RouterProvider, useNavigate, Provider, QueryClient, QueryClientProvider, configureStore,
          userReducer, setUser, setDaftarPersona, clearUser, KinerjaGuruPage, Forbidden, Ringkasan, Portal,
          pasangPembersihCacheSesi, pasangPenjagaKinerjaGuru, akhiriSesiDashboardKepala, adalahKunciKinerja, penyimpanTenggat,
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
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{"DEV":false,"VITE_API_URL":"http://api.tiruan.test"}' },
    loader: { '.svg': 'dataurl', '.png': 'empty', '.jpg': 'empty', '.css': 'empty' },
    plugins: [plugin],
  });
  m = createRequire(import.meta.url)(keluar);
});

const PERINGKAT = 'guru/peringkat';
const KG = '/dashboard/kepala-sekolah/kinerja-guru?tab=peringkat';
const GURU = '/dashboard/guru-sekolah';
const RINGKASAN = '/dashboard/kepala-sekolah';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = () => `${b64({ alg: 'none' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 3600, timezone_sekolah: 'Asia/Jakarta' })}.x`;
const galatHttp = (status, data) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data } });
const tunggu = (ms = 30) => new Promise((r) => { setTimeout(r, ms); });
const baris = (nama) => ({
  status: 'terperingkat', alasan: null, guru: { id: 1, nama }, kepala_sekolah: false, slot_wajib: 30, slot_hadir: 30, hari_efektif: 10,
  komponen: {}, gabungan: { nilai: 80, komponen_dipakai: 1 }, peringkat: { gabungan: 1 },
});
const jawabPeringkat = (nama) => ({
  data: {
    data: [baris(nama)],
    meta: {
      halaman: 1, batas: 50, total_guru: 1, jumlah_terperingkat: 1, ambang: { slot_wajib_min: 20, hari_efektif_min: 5 },
      periode: { dari: '2026-12-01', sampai: '2026-12-10', kosong: false, hari_efektif_sekolah: 8 },
    },
  },
});

let dom;
let lingkungan;
beforeEach(() => {
  dom = pasangDomUji();
  m.penyimpanTenggat.bersihkan();
  mock.method(console, 'error', () => {});
});
afterEach(() => {
  lingkungan?.bongkar();
  lingkungan = null;
  mock.restoreAll();
  dom?.lepas();
});
after(() => { m.penyimpanTenggat.bersihkan(); });

/**
 * Memasang aplikasi kecil: router memori dengan portal guru, Ringkasan, Kinerja Guru (halaman NYATA), dan /forbidden (halaman
 * NYATA), penyimpan Redux nyata, pembersih sesi dan penjaga seperti index.jsx. `jawab(jalur, params, nomor)` memprogram HTTP.
 */
function pasang({
  awal = [KG], indeks, bentuk = 'SMA', strict = false, jawab,
} = {}) {
  const panggilan = [];
  globalThis.__klien = {
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params });
      const isi = await jawab(jalur, opsi?.params, panggilan.filter((p) => p.jalur === jalur).length);
      if (isi instanceof Error) throw isi;
      return isi;
    },
  };
  const store = m.configureStore({ reducer: { user: m.userReducer } });
  store.dispatch(m.setUser({
    name: 'Kepala Uji', role: 'pegawai', userId: 7, accessToken: token(), bentukPendidikan: bentuk,
    daftarPersona: [{ kode: 'kepala_sekolah', label: 'Kepala' }, { kode: 'guru_mapel', label: 'Guru' }],
  }));
  store.dispatch(m.setDaftarPersona([{ kode: 'kepala_sekolah', label: 'Kepala' }, { kode: 'guru_mapel', label: 'Guru' }]));
  // setUser tidak membawa bentuk pendidikan pada semua versi reducer; setDataSekolah dipakai bila ada.
  const qc = new m.QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const lepasSesi = m.pasangPembersihCacheSesi({ store, queryClient: qc, saatBerakhir: m.akhiriSesiDashboardKepala });
  const lepasPenjaga = m.pasangPenjagaKinerjaGuru({ store, queryClient: qc, jedaPeriksaMs: 0 });
  const router = m.createMemoryRouter([
    { path: GURU, element: m.React.createElement(m.Portal, { nama: 'Portal Guru' }) },
    { path: RINGKASAN, element: m.React.createElement(m.Ringkasan) },
    { path: '/dashboard/kepala-sekolah/kinerja-guru', element: m.React.createElement(m.KinerjaGuruPage) },
    { path: '/forbidden', element: m.React.createElement(m.Forbidden) },
  ], { initialEntries: awal, initialIndex: indeks ?? awal.length - 1 });
  const akar = m.createRoot(dom.akar);
  const isi = m.React.createElement(
    m.Provider, { store },
    m.React.createElement(m.QueryClientProvider, { client: qc }, m.React.createElement(m.RouterProvider, { router })),
  );
  akar.render(strict ? m.React.createElement(m.React.StrictMode, null, isi) : isi);
  lingkungan = {
    store, qc, router, panggilan,
    teks: () => dom.akar.textContent,
    keluarga: () => qc.getQueryCache().findAll({ predicate: (q) => m.adalahKunciKinerja(q.queryKey) }),
    gets: (bagian) => panggilan.filter((p) => p.jalur.includes(bagian)).length,
    bongkar: () => { akar.unmount(); lepasSesi(); lepasPenjaga(); qc.clear(); },
  };
  return lingkungan;
}



describe('jaring pengaman: halaman Kinerja Guru dilepas membuang cache', () => {
  it('kontrol positif: halaman dirender, satu GET peringkat, nama tampil', async () => {
    const l = pasang({ jawab: () => jawabPeringkat('Nama Lama') });
    await tunggu();
    assert.equal(l.gets(PERINGKAT), 1);
    assert.match(l.teks(), /Nama Lama/);
    assert.equal(l.keluarga().length, 1);
  });

  it('POP dari portal lain: kembali ke Kinerja Guru memakai GET baru, bukan hasil lama (persona Redux masih lama)', async () => {
    let n = 0;
    const l = pasang({
      jawab: async () => {
        n += 1;
        if (n === 1) return jawabPeringkat('Nama Lama');
        await tunggu(40);
        return jawabPeringkat('Nama Baru');
      },
    });
    await tunggu();
    assert.match(l.teks(), /Nama Lama/);
    // Pindah ke portal guru TANPA lewat ProfileMenu (tautan, bilah alamat, atau navigasi lain), lalu tombol kembali (POP).
    await l.router.navigate(GURU);
    await tunggu();
    assert.match(l.teks(), /Portal Guru/);
    assert.equal(l.keluarga().length, 0, 'cache Kinerja Guru dibuang saat halaman lepas');
    await l.router.navigate(-1);
    await tunggu(10);
    assert.doesNotMatch(l.teks(), /Nama Lama/, 'tidak ada hasil lama saat kembali');
    await tunggu(80);
    assert.equal(l.gets(PERINGKAT), 2, 'GET baru');
    assert.match(l.teks(), /Nama Baru/);
    assert.equal(l.store.getState().user.userId, 7, 'persona Redux tidak berubah selama itu');
  });

  it('pengalihan 403 dari Ringkasan lalu kembali ke Kinerja Guru (Redux masih lama): GET baru, bukan hasil lama', async () => {
    let n = 0;
    const l = pasang({
      awal: [KG],
      jawab: async (jalur) => {
        if (jalur.endsWith('/ringkasan')) return galatHttp(403, { kode: 'AKSES_DITOLAK' });
        n += 1;
        return jawabPeringkat(n === 1 ? 'Nama Lama' : 'Nama Baru');
      },
    });
    await tunggu();
    assert.match(l.teks(), /Nama Lama/);
    await l.router.navigate(RINGKASAN);
    await tunggu(60);
    assert.equal(l.router.state.location.pathname, '/forbidden', 'Ringkasan dialihkan ke halaman terlarang');
    assert.equal(l.keluarga().length, 0);
    await l.router.navigate(-1);
    await tunggu(80);
    assert.equal(l.router.state.location.pathname, '/dashboard/kepala-sekolah/kinerja-guru');
    assert.equal(l.gets(PERINGKAT), 2);
    assert.match(l.teks(), /Nama Baru/);
    assert.doesNotMatch(l.teks(), /Nama Lama/);
  });

  it('pengalihan /forbidden dari Kinerja Guru sendiri (403) juga membuang cache', async () => {
    const l = pasang({ jawab: (jalur) => (jalur.includes(PERINGKAT) ? jawabPeringkat('Nama Lama') : galatHttp(403, { kode: 'AKSES_DITOLAK' })) });
    await tunggu();
    assert.match(l.teks(), /Nama Lama/);
    await l.router.navigate('/dashboard/kepala-sekolah/kinerja-guru?tab=perangkat-ajar');
    await tunggu(60);
    assert.equal(l.router.state.location.pathname, '/forbidden');
    assert.equal(l.keluarga().filter((q) => q.state.data !== undefined).length, 0, 'tidak ada nama guru tersisa');
  });

  it('pindah tab di dalam halaman TIDAK membersihkan: cache tab dipakai dan tanpa GET baru', async () => {
    const l = pasang({ jawab: (jalur) => (jalur.includes('perangkat-ajar') ? { data: { data: { ringkasan: { total: 0 } }, meta: {} } } : jawabPeringkat('Nama Lama')) });
    await tunggu();
    assert.equal(l.gets(PERINGKAT), 1);
    await l.router.navigate('/dashboard/kepala-sekolah/kinerja-guru?tab=perangkat-ajar');
    await tunggu(40);
    assert.equal(l.gets('perangkat-ajar'), 1);
    assert.ok(l.keluarga().some((q) => q.queryKey[3] === 'peringkat' && q.state.data !== undefined), 'cache Peringkat tetap');
    await l.router.navigate('/dashboard/kepala-sekolah/kinerja-guru?tab=peringkat');
    await tunggu(40);
    assert.equal(l.gets(PERINGKAT), 1, 'kembali ke tab memakai cache segar');
    assert.match(l.teks(), /Nama Lama/);
  });

  it('StrictMode (dev): pasang, lepas, pasang lagi tidak membersihkan salah dan tidak membuat putaran GET', async () => {
    const l = pasang({ strict: true, jawab: () => jawabPeringkat('Nama Lama') });
    await tunggu(80);
    assert.match(l.teks(), /Nama Lama/, 'hasil tampil sesudah pemasangan ulang');
    assert.ok(l.keluarga().some((q) => q.state.data !== undefined), 'cache tidak dibuang oleh pelepasan semu');
    const sesudahMulai = l.gets(PERINGKAT);
    assert.ok(sesudahMulai >= 1 && sesudahMulai <= 2, `GET awal ${sesudahMulai}`);
    await tunggu(120);
    assert.equal(l.gets(PERINGKAT), sesudahMulai, 'tidak ada putaran permintaan');
  });

  it('StrictMode: pelepasan semu (lepas lalu pasang sinkron) tidak membuang kunci milik id aktif yang sudah ada', async () => {
    const l = pasang({ strict: true, jawab: () => jawabPeringkat('Nama Lama') });
    const kunciSemai = ['kepala-sekolah', 7, 'kinerja-guru', 'peringkat', 'semai'];
    l.qc.setQueryData(kunciSemai, { data: [{ guru: { nama: 'Semai' } }], meta: {} });
    await tunggu(80);
    assert.deepEqual(l.qc.getQueryData(kunciSemai), { data: [{ guru: { nama: 'Semai' } }], meta: {} }, 'pembersihan ditunda sampai semua instansi lepas');
    await l.router.navigate(GURU);
    await tunggu(40);
    assert.equal(l.qc.getQueryData(kunciSemai), undefined, 'pelepasan sungguhan membersihkan');
  });

  it('StrictMode: pelepasan sungguhan sesudahnya tetap membersihkan', async () => {
    const l = pasang({ strict: true, jawab: () => jawabPeringkat('Nama Lama') });
    await tunggu(80);
    await l.router.navigate(GURU);
    await tunggu(40);
    assert.equal(l.keluarga().length, 0);
  });

  it('pembersihan hanya untuk id aktif: cache DK-B id lain pada klien yang sama tidak disentuh', async () => {
    const l = pasang({ jawab: () => jawabPeringkat('Nama Lama') });
    await tunggu();
    l.qc.setQueryData(['kepala-sekolah', 99, 'kinerja-guru', 'peringkat', 'x'], { data: [{ rahasia: 1 }] });
    await l.router.navigate(GURU);
    await tunggu(40);
    assert.deepEqual(l.qc.getQueryData(['kepala-sekolah', 99, 'kinerja-guru', 'peringkat', 'x']), { data: [{ rahasia: 1 }] });
    assert.equal(l.keluarga().filter((q) => q.queryKey[1] === 7).length, 0);
  });
});

describe('pesan akses 403 DK-B di tujuan yang bertahan', () => {
  const kasus = [
    ['MI', 'kepala madrasah'], ['MTs', 'kepala madrasah'], ['MA', 'kepala madrasah'],
    ['SD', 'kepala sekolah'], ['SMP', 'kepala sekolah'], ['SMA', 'kepala sekolah'], ['SMK', 'kepala sekolah'],
  ];
  kasus.forEach(([bentuk, jabatan]) => {
    it(`${bentuk}: halaman terlarang menampilkan "${jabatan}" tanpa kata Anda`, async () => {
      const l = pasang({ bentuk, jawab: () => galatHttp(403, { kode: 'AKSES_DITOLAK' }) });
      await tunggu(80);
      assert.equal(l.router.state.location.pathname, '/forbidden');
      assert.equal(l.router.state.location.state.pesanAkses, `Akses ditolak. Akun ini tidak terdaftar sebagai ${jabatan} aktif.`);
      assert.match(l.teks(), new RegExp(`Akses ditolak\\. Akun ini tidak terdaftar sebagai ${jabatan} aktif\\.`));
      assert.doesNotMatch(l.teks(), /\bAnda\b/);
      const lain = jabatan === 'kepala madrasah' ? /kepala sekolah/ : /kepala madrasah/;
      assert.doesNotMatch(l.teks(), lain);
    });
  });

  it('403 dari halaman kepala lain (Ringkasan) tetap memakai pesan terlarang umum', async () => {
    const l = pasang({ awal: [RINGKASAN], jawab: () => galatHttp(403, { kode: 'AKSES_DITOLAK' }) });
    await tunggu(80);
    assert.equal(l.router.state.location.pathname, '/forbidden');
    assert.match(l.teks(), /Anda tidak memiliki izin untuk mengakses halaman ini\./);
  });

  it('pesan di state navigasi yang bukan teks atau terlalu panjang tidak dipakai', async () => {
    const l = pasang({ awal: [GURU], jawab: () => ({}) });
    await tunggu();
    await l.router.navigate('/forbidden', { state: { pesanAkses: { x: 1 } } });
    await tunggu(30);
    assert.match(l.teks(), /Anda tidak memiliki izin/);
    await l.router.navigate('/forbidden', { state: { pesanAkses: 'x'.repeat(500) }, replace: true });
    await tunggu(30);
    assert.doesNotMatch(l.teks(), /xxxxx/);
  });
});
