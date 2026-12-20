// Alur layar guru piket dengan komponen ASLI, TanStack Query, redux, dan react-dom klien (DOM mini utils/ujiDom.js),
// terhadap API tiruan menurut kontrak. Yang dijaga: apa yang terkirim, berapa permintaan, dan pesan yang tampil.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../../../utils/ujiDom.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import { HARI, hariIso, tambahHari } from './aturan.js';

const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));
const wajib = createRequire(import.meta.url);
const ADMIN = '/api/v1/admin-sekolah';
const ZONA = 'Asia/Jakarta';

const MUI_TIRUAN = `
const React = require('react');
const BOLEH = /^(id|role|aria-|data-|on[A-Z]|type|hidden|disabled|checked|href|to)/;
const buat = (tag) => React.forwardRef(({ component, children, ...p }, ref) => {
  const tipe = component ?? tag;
  // Isian dibiarkan tak terkendali: uji memanggil onChange langsung.
  const anak = tipe === 'input' || tipe === 'textarea' ? undefined : children;
  const sisa = Object.fromEntries(Object.entries(p).filter(([k]) => BOLEH.test(k)));
  if ('checked' in sisa) { sisa['data-checked'] = String(sisa.checked); delete sisa.checked; }
  return React.createElement(tipe, { ...sisa, ref }, anak);
});
const Buka = ({ open, children }) => (open ? React.createElement('div', null, children) : null);
const Nihil = () => null;
module.exports = {
  Box: buat('div'), Button: buat('button'), ButtonBase: buat('button'), Typography: buat('span'), Paper: buat('div'),
  Table: buat('table'), TableHead: buat('thead'), TableBody: buat('tbody'), TableRow: buat('tr'), TableCell: buat('td'),
  Dialog: Buka, Popover: Buka, Portal: ({ children }) => children ?? null, Pagination: Nihil, Skeleton: Nihil,
  CircularProgress: Nihil, useMediaQuery: () => false,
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
  'IsianTanggalString\\.jsx$': `
    const React = require('react');
    module.exports = ({ id, nilai, onChange }) => React.createElement('input', { id, 'data-nilai': nilai, onChange: (e) => onChange(e.target.value) });
  `,
  '(^|/)axiosInstance(\\.js)?$': `
    const kirim = (metode) => (...a) => globalThis.__klien(metode, ...a);
    export default { get: kirim('get'), post: kirim('post'), put: kirim('put'), delete: kirim('delete') };
  `,
};
const plugin = {
  name: 'tiruan-piket',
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
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-piket-')), 'bundel.cjs');
  await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import { Provider } from 'react-redux';
        import { configureStore } from '@reduxjs/toolkit';
        import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
        import HalamanPenggantian from 'src/apps/admin-sekolah/guru-piket/HalamanPenggantian.jsx';
        import HalamanJadwalPiket from 'src/apps/admin-sekolah/guru-piket/HalamanJadwalPiket.jsx';
        const { act } = React;
        export {
          React, act, createRoot, Provider, configureStore, QueryClient, QueryClientProvider, HalamanPenggantian, HalamanJadwalPiket,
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

const HARI_INI = hariIniSekolah(ZONA);
const NAMA_HARI = HARI[hariIso(HARI_INI)];
const entri = (ubah = {}) => ({
  kelompok_id: 'k1', tanggal: HARI_INI, status: 'DIKONFIRMASI', jadwal_ids: ['j3'], jam_mulai: '09:00:00', jam_selesai: '09:40:00',
  jumlah_jam: 1, kelas: 'VII A', mata_pelajaran: 'IPA', guru_asal: { pegawai_id: 7, nama: 'Rahma' },
  pengganti: { pegawai_id: 9, nama: 'Sari' }, peran_pemilih: 'PIKET', dipilih_oleh: 'Budi', alasan_jenis: 'IZIN',
  dibuat_pada: '2026-12-20T01:00:00Z', terisi: false, jumlah_berhalangan_guru_asal: 0, ...ubah,
});
const sesi = (id, waktu, ubah = {}) => ({ id, waktu, hari: NAMA_HARI, kategori: 'KBM', kelas: 'VII A', mata_pelajaran: 'IPA', ...ubah });
const tolak = (status, data, headers = {}) => Promise.reject(Object.assign(new Error('x'), { response: { status, data, headers } }));

let dom;
let root;
let toko;
let klienKueri;
let kirim;
let jawab;
let daftar;
let piket;
let actSebelum;

beforeEach(() => {
  actSebelum = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  dom = pasangDomUji();
  kirim = [];
  jawab = {};
  daftar = [entri(), entri({ kelompok_id: 'k2', status: 'DIBATALKAN', sebab_batal: 'JADWAL_BERUBAH', pengganti: { pegawai_id: 8, nama: 'Tono' } })];
  piket = [{ id: 'p1', pegawai_id: 7, nama: 'Rahma', hari_iso: 1, tanggal: null, catatan: null }];
  globalThis.__klien = async (metode, url, lain) => {
    kirim.push([metode, url, lain]);
    const khusus = jawab[`${metode} ${url}`];
    if (khusus) return khusus();
    const data = {
      [`${ADMIN}/penggantian`]: daftar,
      [`${ADMIN}/guru-piket`]: piket,
      [`${ADMIN}/dropdown/guru`]: [{ id: 7, name: 'Rahma' }],
      [`${ADMIN}/guru`]: [{ id: 7, nip: '123', User: { name: 'Rahma' } }],
      [`${ADMIN}/jadwal-mapel`]: [
        sesi('j1', '07:00 - 07:40'), sesi('j2', '07:40 - 08:20'), sesi('j3', '09:00 - 09:40'),
        sesi('jx', '10:00 - 10:40', { kategori: 'Istirahat', kelas: 'JEDA' }),
      ],
      [`${ADMIN}/penggantian/kandidat`]: [
        { pegawai_id: 9, nama: 'Sari', sama_mapel: true, jam_hari_ini: 2, beban_penggantian: 1 },
        { pegawai_id: 11, nama: 'Wati', sama_mapel: false, jam_hari_ini: 0, beban_penggantian: 0 },
      ],
    }[url] ?? {};
    return { data: { data } };
  };
  root = m.createRoot(dom.akar);
  klienKueri = new m.QueryClient({ defaultOptions: { queries: { retry: false } } });
  toko = m.configureStore({
    reducer: { user: (s = { userId: 'u1', sekolahId: 's1', role: 'admin sekolah', timezone_sekolah: ZONA }) => s },
  });
});
afterEach(async () => {
  await m.act(async () => { root.unmount(); });
  klienKueri.clear();
  dom.lepas();
  delete globalThis.__klien;
  if (actSebelum === undefined) delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  else globalThis.IS_REACT_ACT_ENVIRONMENT = actSebelum;
});

const aksi = (fn) => m.act(async () => { fn(); });
const tunggu = (ms) => m.act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const tenang = async () => { for (let i = 0; i < 6; i += 1) await tunggu(5); };
const pasang = async (Halaman) => {
  const h = m.React.createElement;
  await aksi(() => root.render(h(m.Provider, { store: toko }, h(m.QueryClientProvider, { client: klienKueri }, h(Halaman)))));
  await tenang();
};

const badan = () => dom.dokumen.body;
const teks = () => badan().textContent;
const ambil = (id) => badan().querySelector(`[id="${id}"]`);
const tombol = (nama) => badan().querySelectorAll('button').filter((el) => el.textContent === nama);
const props = (el) => el[Object.keys(el).find((k) => k.startsWith('__reactProps'))];
const tekan = async (el) => { await aksi(() => el.klik()); await tenang(); };
const isi = (el, sasaran) => aksi(() => props(el).onChange({ target: sasaran }));
const pilih = async (id, nilai) => { await tekan(ambil(id)); await tekan(ambil(`${id}-o-${nilai}`)); };
const kotak = (nilai) => badan().querySelectorAll('input').find((el) => props(el)['data-checked'] !== undefined && el.parentNode.textContent.includes(nilai));
const radio = (nama) => badan().querySelectorAll('input').find((el) => el.parentNode.textContent === nama);
const ke = (metode, url) => kirim.filter(([md, u]) => md === metode && u === url);

/** Membuka dialog tunjuk dan memilih guru serta dua jam pelajaran. */
const isiTunjuk = async () => {
  await tekan(tombol('Tunjuk pengganti')[0]);
  await pilih('piket-guru-asal', 7);
  await isi(kotak('07:00 - 07:40'), { checked: true });
  await isi(kotak('07:40 - 08:20'), { checked: true });
};
const simpanTunjuk = () => tombol('Tunjuk pengganti').at(-1);

describe('daftar penggantian', () => {
  it('satu GET untuk hari ini; hanya yang masih aktif dapat diganti atau dibatalkan', async () => {
    await pasang(m.HalamanPenggantian);
    assert.deepEqual(kirim, [['get', `${ADMIN}/penggantian`, { params: { dari: HARI_INI, sampai: HARI_INI } }]]);
    assert.match(teks(), /Jadwal pelajaran berubah/);
    assert.match(teks(), /Dipilih Budi \(Guru piket\)/);
    // Tabel dan daftar ponsel sama-sama digambar, jadi satu baris aktif = dua tombol.
    assert.equal(tombol('Ganti').length, 2);
    assert.equal(tombol('Batalkan').length, 2);
  });

  it('rentang lebih dari 31 hari tidak dikirim ke server', async () => {
    await pasang(m.HalamanPenggantian);
    kirim.length = 0;
    await isi(ambil('ganti-sampai'), { value: tambahHari(HARI_INI, 31) });
    await tenang();
    assert.match(teks(), /Rentang paling lama 31 hari\./);
    assert.deepEqual(kirim, []);
  });

  it('pesan server tampil bila daftar gagal dimuat', async () => {
    jawab[`get ${ADMIN}/penggantian`] = () => tolak(400, { msg: 'Rentang tidak sah.' });
    await pasang(m.HalamanPenggantian);
    assert.match(teks(), /Rentang tidak sah\./);
    assert.equal(tombol('Coba lagi').length, 1);
  });
});

describe('tunjuk pengganti', () => {
  it('jam KBM guru pada hari itu, satu permintaan kandidat, badan sesuai kontrak, dan pesan server tampil', async () => {
    await pasang(m.HalamanPenggantian);
    kirim.length = 0;
    await isiTunjuk();
    assert.doesNotMatch(teks(), /JEDA/);
    assert.match(teks(), /Sudah ada pengganti: Sari/);
    assert.equal(props(kotak('09:00 - 09:40')).disabled, true);
    await tunggu(700);
    await tenang();
    const kandidat = ke('get', `${ADMIN}/penggantian/kandidat`);
    assert.deepEqual(kandidat.map((k) => k[2]), [{ params: { jadwal_ids: 'j1,j2', tanggal: HARI_INI } }]);
    assert.equal(ke('get', `${ADMIN}/jadwal-mapel`).length, 1);

    await pilih('piket-pengganti', 11);
    await isi(radio('Berhalangan'), { checked: true });
    await tekan(simpanTunjuk());
    assert.match(teks(), /Alasan wajib diisi, 5 sampai 300 karakter\./);
    assert.equal(ke('post', `${ADMIN}/penggantian`).length, 0);

    await isi(ambil('piket-alasan'), { value: 'Rapat dinas' });
    jawab[`post ${ADMIN}/penggantian`] = () => tolak(409, { kode: 'ALASAN_TIDAK_COCOK', msg: 'Jenis alasan tidak sesuai dengan keadaan guru yang digantikan' });
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', `${ADMIN}/penggantian`)[0][2], {
      tanggal: HARI_INI, jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 11, alasan_jenis: 'BERHALANGAN', alasan: 'Rapat dinas',
    });
    assert.match(teks(), /Jenis alasan tidak sesuai dengan keadaan guru yang digantikan/);

    await isi(radio('Izin'), { checked: true });
    await isi(ambil('piket-alasan'), { value: '' });
    assert.doesNotMatch(teks(), /Jenis alasan tidak sesuai/);
    jawab[`post ${ADMIN}/penggantian`] = async () => ({
      data: { data: { pengganti: { nama: 'Wati' }, guru_asal: { nama: 'Rahma' }, dilewati_terisi: ['j2'] } },
    });
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', `${ADMIN}/penggantian`)[0][2], {
      tanggal: HARI_INI, jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 11, alasan_jenis: 'IZIN',
    });
    assert.equal(ambil('piket-alasan'), null, 'dialog tertutup');
    assert.match(teks(), /Wati menggantikan Rahma\. 1 jam pelajaran dilewati karena sudah diisi\./);
    assert.equal(ke('get', `${ADMIN}/penggantian`).length, 1, 'daftar dimuat ulang sekali');
    assert.equal(ke('get', `${ADMIN}/penggantian/kandidat`).length, 0);
  });

  it('klik ganda hanya mengirim sekali; 429 menahan tombol', async () => {
    await pasang(m.HalamanPenggantian);
    await isiTunjuk();
    await tunggu(700);
    await tenang();
    await pilih('piket-pengganti', 11);
    await isi(radio('Izin'), { checked: true });
    let lepas;
    jawab[`post ${ADMIN}/penggantian`] = () => new Promise((_, gagal) => { lepas = gagal; });
    const simpan = simpanTunjuk();
    await aksi(() => { simpan.klik(); simpan.klik(); });
    await tenang();
    assert.equal(ke('post', `${ADMIN}/penggantian`).length, 1);
    await aksi(() => lepas(Object.assign(new Error('x'), { response: { status: 429, data: {}, headers: { 'retry-after': '30' } } })));
    await tenang();
    assert.match(teks(), /Terlalu sering, coba lagi sebentar/);
    assert.match(teks(), /Tunjuk pengganti \(\d+ detik\)/);
  });
});

describe('ganti dan batalkan', () => {
  it('kandidat tidak memuat pengganti sekarang; PUT hanya berisi pengganti', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Ganti')[0]);
    await tekan(ambil('piket-pengganti'));
    assert.equal(ambil('piket-pengganti-o-9'), null);
    await tekan(ambil('piket-pengganti-o-11'));
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.deepEqual(ke('put', `${ADMIN}/penggantian/k1`).map((k) => k[2]), [{ pengganti_pegawai_id: 11 }]);
    assert.equal(tombol('Simpan pengganti').length, 0);
  });

  it('pembatalan lewat konfirmasi; galat server membiarkan dialog terbuka', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Batalkan')[0]);
    assert.equal(ke('delete', `${ADMIN}/penggantian/k1`).length, 0);
    jawab[`delete ${ADMIN}/penggantian/k1`] = () => tolak(409, { msg: 'Sesi ini sudah diisi, sehingga penggantiannya tidak dapat diubah' });
    await isi(ambil('piket-alasan-batal'), { value: 'Guru hadir' });
    await tekan(tombol('Ya, batalkan')[0]);
    assert.deepEqual(ke('delete', `${ADMIN}/penggantian/k1`)[0][2], { data: { alasan: 'Guru hadir' } });
    assert.match(teks(), /sudah diisi/);
    delete jawab[`delete ${ADMIN}/penggantian/k1`];
    await tekan(tombol('Ya, batalkan')[0]);
    assert.equal(tombol('Ya, batalkan').length, 0);
    assert.match(teks(), /Penggantian dibatalkan/);
  });
});

describe('jadwal piket', () => {
  it('cabut lewat konfirmasi lalu daftar dimuat ulang', async () => {
    await pasang(m.HalamanJadwalPiket);
    assert.match(teks(), /Setiap Senin/);
    await tekan(tombol('Cabut')[0]);
    assert.match(teks(), /Jadwal piket Rahma \(Setiap Senin\) akan dihapus\./);
    kirim.length = 0;
    await tekan(tombol('Ya, cabut')[0]);
    assert.deepEqual(kirim.map(([md, u]) => [md, u]), [['delete', `${ADMIN}/guru-piket/p1`], ['get', `${ADMIN}/guru-piket`]]);
    assert.equal(tombol('Ya, cabut').length, 0);
  });

  it('tambah mingguan: badan sesuai kontrak dan penolakan server tampil', async () => {
    await pasang(m.HalamanJadwalPiket);
    await tekan(tombol('Tambah jadwal piket')[0]);
    await tekan(tombol('Simpan')[0]);
    assert.match(teks(), /Pilih guru\./);
    assert.equal(ke('post', `${ADMIN}/guru-piket`).length, 0);
    await pilih('piket-guru', 7);
    await pilih('piket-hari', 3);
    jawab[`post ${ADMIN}/guru-piket`] = () => tolak(409, { kode: 'PIKET_SUDAH_ADA', msg: 'Guru ini sudah terjadwal piket pada hari atau tanggal tersebut' });
    await tekan(tombol('Simpan')[0]);
    assert.deepEqual(ke('post', `${ADMIN}/guru-piket`)[0][2], { pegawai_id: 7, hari_iso: 3 });
    assert.match(teks(), /Guru ini sudah terjadwal piket pada hari atau tanggal tersebut/);
  });

  it('tambah satu tanggal dengan catatan', async () => {
    await pasang(m.HalamanJadwalPiket);
    await tekan(tombol('Tambah jadwal piket')[0]);
    await pilih('piket-guru', 7);
    await isi(radio('Satu tanggal'), { checked: true });
    await isi(ambil('piket-tanggal'), { value: HARI_INI });
    await isi(ambil('piket-catatan'), { value: ' Gerbang ' });
    await tekan(tombol('Simpan')[0]);
    assert.deepEqual(ke('post', `${ADMIN}/guru-piket`)[0][2], { pegawai_id: 7, tanggal: HARI_INI, catatan: 'Gerbang' });
    assert.equal(tombol('Simpan').length, 0);
  });
});
