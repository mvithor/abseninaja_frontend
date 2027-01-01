// Alur layar guru piket dengan komponen ASLI, TanStack Query, redux, dan react-dom klien (DOM mini utils/ujiDom.js),
// terhadap API tiruan menurut kontrak. Yang dijaga: apa yang terkirim, berapa permintaan, dan pesan yang tampil.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { pasangDomUji } from '../../../utils/ujiDom.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import { formatTanggal } from '../../agenda-akademik/aturanAgenda.js';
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
        import { naikkanGenerasiSesi } from 'src/utils/cacheSesi.js';
        import { KonteksPortalLayar } from 'src/portals/konteksLayar.js';
        const { act } = React;
        export {
          React, act, createRoot, Provider, configureStore, QueryClient, QueryClientProvider, HalamanPenggantian, HalamanJadwalPiket,
          naikkanGenerasiSesi, KonteksPortalLayar,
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
// Tombol Ganti dan Pilih pengganti bergantung pada jam: jam uji dipatok pada hari ini agar hasilnya tidak ikut jam mesin.
const pukul = (jam) => Date.parse(`${HARI_INI}T${jam}:00+07:00`);
const NAMA_HARI = HARI[hariIso(HARI_INI)];
const LUSA = tambahHari(HARI_INI, 3);
const DUA_MINGGU = tambahHari(HARI_INI, 14);
const RENTANG_PERLU = { dari: HARI_INI, sampai: DUA_MINGGU };
const entri = (ubah = {}) => ({
  kelompok_id: 'k1', tanggal: HARI_INI, status: 'DIKONFIRMASI', jadwal_ids: ['j3'], jam_mulai: '09:00:00', jam_selesai: '09:40:00',
  jumlah_jam: 1, kelas: 'VII A', mata_pelajaran: 'IPA', guru_asal: { pegawai_id: 7, nama: 'Rahma' },
  pengganti: { pegawai_id: 9, nama: 'Sari' }, peran_pemilih: 'PIKET', dipilih_oleh: 'Budi', alasan_jenis: 'IZIN',
  dibuat_pada: '2026-12-20T01:00:00Z', terisi: false, jumlah_berhalangan_guru_asal: 0, ...ubah,
});
const sesi = (id, waktu, ubah = {}) => ({ id, waktu, hari: NAMA_HARI, kategori: 'KBM', kelas: 'VII A', mata_pelajaran: 'IPA', ...ubah });
// Bentuk `data[]` GET monitoring/sesi: satu sesi = satu blok jam.
const blok = (ids, mulai, selesai, ubah = {}) => ({
  sesi_id: ids[0], jadwal_ids: ids, jam_mulai: mulai, jam_selesai: selesai, kelas: { id: 1, nama: 'VII A', jurusan: null },
  mapel: { id: 1, nama: 'IPA' }, guru: { pegawai_id: 7, nama: 'Rahma' }, status: 'belum_mulai', ...ubah,
});
const BLOK_LAIN = blok(['z1'], '07:00', '07:40', { guru: { pegawai_id: 12, nama: 'Cadangan' }, kelas: { id: 2, nama: 'VIII B', jurusan: null } });
const jawabSesi = (data, meta = {}) => ({ data: { status: 'success', data, meta: { keadaan: data.length ? 'ada' : 'tanpa_sesi', keterangan_libur: null, ...meta } } });
const tolak = (status, data, headers = {}) => Promise.reject(Object.assign(new Error('x'), { response: { status, data, headers } }));

let dom;
let root;
let toko;
let klienKueri;
let kirim;
let jawab;
let daftar;
let piket;
let perlu;
let sesiPerTanggal;
let actSebelum;

beforeEach(() => {
  actSebelum = globalThis.IS_REACT_ACT_ENVIRONMENT;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  mock.timers.enable({ apis: ['Date', 'setInterval'], now: pukul('10:00') });
  // Jeda 429 disimpan per sesi masuk: tiap uji memakai sesi baru.
  m.naikkanGenerasiSesi();
  dom = pasangDomUji();
  kirim = [];
  jawab = {};
  daftar = [entri(), entri({ kelompok_id: 'k2', status: 'DIBATALKAN', sebab_batal: 'JADWAL_BERUBAH', pengganti: { pegawai_id: 8, nama: 'Tono' } })];
  perlu = [];
  sesiPerTanggal = {
    [HARI_INI]: [blok(['j1', 'j2'], '07:00', '08:20'), blok(['j3'], '09:00', '09:40'), BLOK_LAIN],
    [LUSA]: [blok(['f1'], '11:00', '11:40', { kelas: { id: 3, nama: 'IX C', jurusan: null } })],
  };
  piket = [{ id: 'p1', pegawai_id: 7, nama: 'Rahma', hari_iso: 1, tanggal: null, catatan: null }];
  globalThis.__klien = async (metode, url, lain) => {
    kirim.push([metode, url, lain]);
    const khusus = jawab[`${metode} ${url}`];
    if (khusus) return khusus(lain);
    if (metode === 'get' && url === `${ADMIN}/penggantian/perlu`) return { data: { data: perlu, meta: RENTANG_PERLU } };
    if (metode === 'get' && url === SESI) return jawabSesi(sesiPerTanggal[lain.params.tanggal] ?? []);
    const data = {
      [`${ADMIN}/penggantian`]: daftar,
      [`${ADMIN}/guru-piket`]: piket,
      [`${ADMIN}/dropdown/guru`]: [{ id: 7, nama: 'Rahma', kategori: 'Guru' }, { nama: 'Tanpa Id' }, { pegawai_id: 12, nama: 'Cadangan' }],
      [`${ADMIN}/guru`]: [{ id: 7, nip: '123', User: { name: 'Rahma' } }],
      [`${ADMIN}/jadwal-mapel`]: [
        sesi('j1', '07:00:00 - 07:40:00'), sesi('j2', '07:40:00 - 08:20:00'), sesi('j3', '09:00:00 - 09:40:00'),
        sesi('jx', '10:00:00 - 10:40:00', { kategori: 'Istirahat', kelas: 'JEDA' }),
        sesi('f1', '11:00:00 - 11:40:00', { hari: HARI[hariIso(LUSA)], kelas: 'IX C' }),
      ],
      [`${ADMIN}/penggantian/kandidat`]: [
        { pegawai_id: 9, nama: 'Sari', sama_mapel: true, jam_hari_ini: 2, beban_penggantian: 1 },
        { pegawai_id: 11, nama: 'Wati', sama_mapel: false, jam_hari_ini: 0, beban_penggantian: 0 },
      ],
    }[url] ?? { id: 'p1', kelompok_id: 'k9', status: 'DIBATALKAN' };
    return { data: { data: metode === 'get' ? data : { id: 'p1', kelompok_id: 'k9', status: 'DIBATALKAN' } } };
  };
  root = m.createRoot(dom.akar);
  klienKueri = new m.QueryClient({ defaultOptions: { queries: { retry: false } } });
  toko = m.configureStore({
    reducer: {
      user: (s = { userId: 'u1', sekolahId: 's1', role: 'admin sekolah', timezone_sekolah: ZONA }, a = {}) => (
        a.type === 'ganti' ? { ...s, ...a.isi } : s
      ),
    },
  });
});
afterEach(async () => {
  await m.act(async () => { root.unmount(); });
  klienKueri.clear();
  dom.lepas();
  mock.timers.reset();
  delete globalThis.__klien;
  if (actSebelum === undefined) delete globalThis.IS_REACT_ACT_ENVIRONMENT;
  else globalThis.IS_REACT_ACT_ENVIRONMENT = actSebelum;
});

const aksi = (fn) => m.act(async () => { fn(); });
const tunggu = (ms) => m.act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const tenang = async () => { for (let i = 0; i < 6; i += 1) await tunggu(5); };
const pasang = async (Halaman, portal = 'admin-sekolah') => {
  const h = m.React.createElement;
  const halaman = h(m.KonteksPortalLayar.Provider, { value: portal }, h(Halaman));
  await aksi(() => root.render(h(m.Provider, { store: toko }, h(m.QueryClientProvider, { client: klienKueri }, halaman))));
  await tenang();
};

const badan = () => dom.dokumen.body;
const teks = () => badan().textContent;
const ambil = (id) => badan().querySelector(`[id="${id}"]`);
const tombol = (nama) => badan().querySelectorAll('button').filter((el) => el.textContent === nama);
const cabut = () => badan().querySelectorAll('button').filter((el) => (el.getAttribute('aria-label') ?? '').startsWith('Cabut jadwal piket '));
const props = (el) => el[Object.keys(el).find((k) => k.startsWith('__reactProps'))];
const tekan = async (el) => { await aksi(() => el.klik()); await tenang(); };
const isi = (el, sasaran) => aksi(() => props(el).onChange({ target: sasaran }));
const pilih = async (id, nilai) => { await tekan(ambil(id)); await tekan(ambil(`${id}-o-${nilai}`)); };
const kotak = (nilai) => badan().querySelectorAll('input').find((el) => props(el).type === 'checkbox' && el.parentNode.textContent.includes(nilai));
const dicentang = (nilai) => props(kotak(nilai)).checked;
/** Nama dan keterangan calon pengganti yang terpilih; undefined bila belum ada. */
const terpilih = () => badan().querySelectorAll('button').find((el) => (el.getAttribute('id') ?? '').startsWith('piket-pengganti-o-') && el.getAttribute('aria-checked') === 'true')?.textContent;
const radio = (nama) => badan().querySelectorAll('input').find((el) => el.parentNode.textContent === nama);
const ke = (metode, url) => kirim.filter(([md, u]) => md === metode && u === url);
const berlabel = (awalan) => badan().querySelectorAll('button').filter((el) => (el.getAttribute('aria-label') ?? '').startsWith(awalan));
const jumlahBarisDaftar = () => berlabel('Rincian ').length;
/** Membuka "Rincian penggantian" baris ke-`i`, membaca pasangan label dan isi serta teks dialognya, lalu menutupnya. */
const rinci = async (i) => {
  await tekan(berlabel('Rincian ')[i]);
  const isi = Object.fromEntries(badan().querySelectorAll('dt').map((dt) => [dt.textContent, dt.parentNode.querySelector('dd').textContent]));
  const semua = teks();
  await tekan(berlabel('Tutup')[0]);
  assert.equal(badan().querySelectorAll('dt').length, 0, 'rincian tertutup');
  return { isi, teks: semua };
};
const rinciSemua = async () => {
  const hasil = [];
  for (let i = 0; i < jumlahBarisDaftar(); i += 1) hasil.push(await rinci(i));
  return hasil;
};
const alasan = async () => (await rinciSemua()).map((r) => [r.isi['Jenis alasan'], r.isi.Alasan]);

/** Membuka dialog tunjuk dan memilih guru serta dua jam pelajaran. */
const isiTunjuk = async () => {
  await tekan(tombol('Tunjuk pengganti')[0]);
  await pilih('piket-guru-asal', 7);
  await isi(kotak('07:00 sampai 07:40'), { checked: true });
  await isi(kotak('07:40 sampai 08:20'), { checked: true });
};
const simpanTunjuk = () => tombol('Tunjuk pengganti').at(-1);

describe('daftar penggantian', () => {
  it('GET hari ini, perlu pengganti, dan rentangnya; hanya yang masih aktif dapat diubah', async () => {
    await pasang(m.HalamanPenggantian);
    assert.deepEqual(ke('get', `${ADMIN}/penggantian`).map((k) => k[2].params), [{ dari: HARI_INI, sampai: HARI_INI }, RENTANG_PERLU]);
    assert.equal(ke('get', `${ADMIN}/penggantian/perlu`).length, 1);
    assert.equal(kirim.length, 3);
    // Satu baris aktif dan satu dibatalkan: hanya yang aktif bertombol.
    assert.equal(tombol('Ganti').length, 1);
    assert.equal(tombol('Batalkan').length, 1);
    assert.equal(kirim.length, 3);
    const [aktif, batal] = await rinciSemua();
    assert.equal(aktif.isi['Dipilih oleh'], 'Budi (Guru piket)');
    assert.equal(batal.isi['Sebab batal'], 'Jadwal pelajaran berubah');
    assert.equal(kirim.length, 3, 'rincian tidak meminta data lagi');
  });

  it('tanggal awal dari tautan notifikasi menjadi rentang daftar', async () => {
    await pasang(() => m.React.createElement(m.HalamanPenggantian, { tanggalAwal: LUSA }));
    assert.deepEqual(ke('get', `${ADMIN}/penggantian`)[0][2].params, { dari: LUSA, sampai: LUSA });
    assert.equal(ambil('ganti-dari').getAttribute('data-nilai'), LUSA);
  });

  for (const portal of ['admin-sekolah', 'waka-kurikulum']) {
    it(`"Tanggal lain" awalnya sepekan lalu sampai dua minggu ke depan (${portal})`, async () => {
      await pasang(m.HalamanPenggantian, portal);
      kirim.length = 0;
      await tekan(tombol('Tanggal lain')[0]);
      await tenang();
      const rentang = { dari: tambahHari(HARI_INI, -7), sampai: DUA_MINGGU };
      assert.equal(ambil('ganti-dari').getAttribute('data-nilai'), rentang.dari);
      assert.equal(ambil('ganti-sampai').getAttribute('data-nilai'), rentang.sampai);
      assert.deepEqual(ke('get', `${ADMIN}/penggantian`).map((k) => k[2].params), [rentang]);
      assert.doesNotMatch(teks(), /Rentang paling lama|tidak boleh sesudah|Isi tanggal awal/);
    });
  }

  it('rentang lebih dari 31 hari tidak dikirim ke server', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Tanggal lain')[0]);
    await isi(ambil('ganti-dari'), { value: HARI_INI });
    await tenang();
    kirim.length = 0;
    await isi(ambil('ganti-sampai'), { value: tambahHari(HARI_INI, 31) });
    await tenang();
    assert.match(teks(), /Rentang paling lama 31 hari\./);
    assert.deepEqual(kirim, []);
  });

  it('pesan server tampil bila daftar gagal dimuat', async () => {
    jawab[`get ${ADMIN}/penggantian`] = ({ params }) => (
      params.sampai === HARI_INI ? tolak(400, { msg: 'Rentang tidak sah.' }) : { data: { data: [] } }
    );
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
    assert.match(teks(), /Sudah diganti Sari/);
    assert.equal(props(kotak('09:00 sampai 09:40')).disabled, true);
    await tunggu(700);
    await tenang();
    const kandidat = ke('get', `${ADMIN}/penggantian/kandidat`);
    assert.deepEqual(kandidat.map((k) => k[2]), [{ params: { jadwal_ids: 'j1,j2', tanggal: HARI_INI } }]);
    assert.equal(ke('get', `${ADMIN}/jadwal-mapel`).length, 1);

    await pilih('piket-pengganti', 11);
    assert.doesNotMatch(teks(), /Jenis alasan/);
    assert.equal(radio('Izin'), undefined);
    assert.equal(radio('Berhalangan'), undefined);

    await isi(ambil('piket-alasan'), { value: 'Rapat dinas' });
    jawab[`post ${ADMIN}/penggantian`] = () => tolak(409, { kode: 'ALASAN_WAJIB', msg: 'Alasan wajib diisi menurut server' });
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', `${ADMIN}/penggantian`)[0][2], {
      tanggal: HARI_INI, jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 11, alasan: 'Rapat dinas',
    });
    assert.match(teks(), /Alasan wajib diisi menurut server/);

    await isi(ambil('piket-alasan'), { value: '' });
    assert.doesNotMatch(teks(), /menurut server/);
    jawab[`post ${ADMIN}/penggantian`] = async () => ({
      data: { data: { kelompok_id: 'k9', pengganti: { nama: 'Wati' }, guru_asal: { nama: 'Rahma' }, dilewati_terisi: ['j2'] } },
    });
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', `${ADMIN}/penggantian`)[0][2], {
      tanggal: HARI_INI, jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 11,
    });
    assert.equal(ambil('piket-alasan'), null, 'dialog tertutup');
    assert.match(teks(), /Wati menggantikan Rahma\. 1 jam pelajaran dilewati karena sudah diisi\./);
    assert.equal(ke('get', `${ADMIN}/penggantian`).length, 2, 'tabel dan rentang perlu pengganti, masing-masing sekali');
    assert.equal(ke('get', `${ADMIN}/penggantian/kandidat`).length, 0);
  });

  it('klik ganda hanya mengirim sekali; 429 menahan tombol', async () => {
    await pasang(m.HalamanPenggantian);
    await isiTunjuk();
    await tunggu(700);
    await tenang();
    await pilih('piket-pengganti', 11);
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
  for (const portal of ['admin-sekolah', 'waka-kurikulum']) {
    it(`menandai guru nonaktif pada jadwal mingguan dan tanggal khusus di ${portal}`, async () => {
      piket = [
        { id: 'p1', pegawai_id: 7, nama: 'Rahma', hari_iso: 1, tanggal: null, pegawai_nonaktif: true },
        { id: 'p2', pegawai_id: 8, nama: 'Sari', tanggal: LUSA, pegawai_nonaktif: true },
        { id: 'p3', pegawai_id: 9, nama: 'Tono', hari_iso: 2, tanggal: null, pegawai_nonaktif: false },
        { id: 'p4', pegawai_id: 10, nama: 'Lama', tanggal: LUSA },
      ];
      await pasang(m.HalamanJadwalPiket, portal);
      const senin = badan().querySelector('[aria-label="Senin"]');
      const selasa = badan().querySelector('[aria-label="Selasa"]');
      const baris = badan().querySelectorAll('tr');
      assert.match(senin.textContent, /RahmaNonaktif/);
      assert.doesNotMatch(selasa.textContent, /Nonaktif/);
      assert.match(baris.find((b) => b.textContent.includes('Sari')).textContent, /SariNonaktif/);
      assert.doesNotMatch(baris.find((b) => b.textContent.includes('Lama')).textContent, /Nonaktif/);
      await tekan(cabut().find((el) => el.getAttribute('aria-label').includes('Rahma')));
      await tekan(tombol('Ya, cabut')[0]);
      assert.equal(ke('delete', `${ADMIN}/guru-piket/p1`).length, 1);
    });
  }

  it('cabut lewat konfirmasi lalu daftar dimuat ulang', async () => {
    await pasang(m.HalamanJadwalPiket);
    const senin = badan().querySelector('[aria-label="Senin"]');
    assert.match(senin.textContent, /Rahma/);
    assert.deepEqual(cabut().map((el) => el.getAttribute('aria-label')), ['Cabut jadwal piket Rahma, Setiap Senin']);
    await tekan(cabut()[0]);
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

const PENGGANTIAN = `${ADMIN}/penggantian`;
const KANDIDAT = `${ADMIN}/penggantian/kandidat`;
const PERLU = `${ADMIN}/penggantian/perlu`;
const SARI = { pegawai_id: 9, nama: 'Sari', sama_mapel: true, jam_hari_ini: 2, beban_penggantian: 1 };
const WATI = { pegawai_id: 11, nama: 'Wati', sama_mapel: false, jam_hari_ini: 0, beban_penggantian: 0 };
const TONO = { pegawai_id: 13, nama: 'Tono', sama_mapel: false, jam_hari_ini: 1, beban_penggantian: 0 };
const isiData = (data) => async () => ({ data: { data } });
const putus = () => Promise.reject(Object.assign(new Error('Network Error'), { request: {} }));
const TIDAK_PASTI = /perubahan mungkin sudah tersimpan/;
const muatUlang = () => kirim.filter(([md]) => md === 'get').map(([, u]) => u);

/** Dialog ganti pada baris pertama dengan Wati terpilih. */
const gantiDenganWati = async () => {
  await tekan(tombol('Ganti')[0]);
  await pilih('piket-pengganti', 11);
  assert.match(terpilih(), /Wati/);
};
/** Dialog tunjuk dua jam dengan Wati. */
const tunjukLengkap = async () => {
  await isiTunjuk();
  await tunggu(700);
  await tenang();
  await pilih('piket-pengganti', 11);
};

describe('pengganti terpilih selalu dari daftar terbaru', () => {
  it('ganti: kandidat tidak lagi memuatnya sesudah 409, pilihan dikosongkan dan tidak terkirim', async () => {
    await pasang(m.HalamanPenggantian);
    await gantiDenganWati();
    jawab[`get ${KANDIDAT}`] = isiData([SARI, TONO]);
    jawab[`put ${PENGGANTIAN}/k1`] = () => tolak(409, { kode: 'PENGGANTI_BENTROK', msg: 'Pengganti bentrok' });
    await tekan(tombol('Simpan pengganti')[0]);
    assert.ok(ambil('piket-pengganti-o-9') || ambil('piket-pengganti-o-13'), 'daftar calon tetap tampil');
    assert.equal(terpilih(), undefined);
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.deepEqual(kirim, []);
    assert.match(teks(), /Pilih guru pengganti\./);
  });

  it('ganti: daftar menjadi kosong, ID lama tidak dapat dikirim', async () => {
    await pasang(m.HalamanPenggantian);
    await gantiDenganWati();
    jawab[`get ${KANDIDAT}`] = isiData([SARI]);
    jawab[`put ${PENGGANTIAN}/k1`] = () => tolak(409, { kode: 'PENGGANTI_TIDAK_SAH', msg: 'Pengganti tidak sah' });
    await tekan(tombol('Simpan pengganti')[0]);
    assert.match(teks(), /Tidak ada guru yang dapat dipilih/);
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.deepEqual(kirim, []);
  });

  it('tombol kirim mati selagi kandidat diambil ulang', async () => {
    await pasang(m.HalamanPenggantian);
    await gantiDenganWati();
    jawab[`get ${KANDIDAT}`] = () => new Promise(() => {});
    jawab[`put ${PENGGANTIAN}/k1`] = () => tolak(409, { kode: 'PENGGANTI_BENTROK', msg: 'Pengganti bentrok' });
    await tekan(tombol('Simpan pengganti')[0]);
    assert.equal(props(tombol('Simpan pengganti')[0]).disabled, true);
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.deepEqual(kirim, []);
  });

  it('tunjuk: jam yang ternyata sudah punya pengganti mengubah pilihan jam dan mengosongkan pengganti', async () => {
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    jawab[`get ${PENGGANTIAN}`] = isiData([...daftar, entri({ kelompok_id: 'k5', jadwal_ids: ['j2'] })]);
    jawab[`post ${PENGGANTIAN}`] = () => tolak(409, { kode: 'SUDAH_ADA_PENGGANTI', msg: 'Sudah ada pengganti lain' });
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.ok(muatUlang().includes(PENGGANTIAN), 'daftar dimuat ulang');
    assert.ok(muatUlang().includes(`${ADMIN}/jadwal-mapel`), 'jadwal dimuat ulang');
    assert.ok(muatUlang().includes(SESI), 'sesi tanggal itu dimuat ulang');
    await tunggu(700);
    await tenang();
    assert.ok(ambil('piket-pengganti-o-9') || ambil('piket-pengganti-o-13'), 'daftar calon tetap tampil');
    assert.equal(terpilih(), undefined);
    assert.deepEqual(ke('get', KANDIDAT).at(-1)[2].params, { jadwal_ids: 'j1', tanggal: HARI_INI });
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.equal(ke('post', PENGGANTIAN).length, 0);
  });

  it('tunjuk: penggantian lama milik guru lain tidak mematikan jam; 409 server lama tetap tampil', async () => {
    daftar = [entri({ kelompok_id: 'k7', jadwal_ids: ['j2'], guru_asal: { pegawai_id: 99, nama: 'Lama' }, pengganti: { pegawai_id: 13, nama: 'Tono' } })];
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    assert.equal(Boolean(props(kotak('07:40 sampai 08:20')).disabled), false);
    assert.doesNotMatch(teks(), /Sudah diganti Tono/);
    jawab[`post ${PENGGANTIAN}`] = () => tolak(409, { kode: 'SUDAH_ADA_PENGGANTI', msg: 'Sudah ada pengganti lain' });
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', PENGGANTIAN)[0][2].jadwal_pelajaran_ids, ['j1', 'j2']);
    assert.match(teks(), /Sudah ada pengganti lain/);
  });

  it('tunjuk: memilih lagi guru yang sama tidak menghapus jam yang sudah dicentang', async () => {
    await pasang(m.HalamanPenggantian);
    await isiTunjuk();
    await pilih('piket-guru-asal', 7);
    assert.equal(dicentang('07:00 sampai 07:40'), true);
    assert.equal(dicentang('07:40 sampai 08:20'), true);
  });

  it('tunjuk: centang dilepas lalu dicentang lagi tidak menghidupkan pilihan lama', async () => {
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    await isi(kotak('07:40 sampai 08:20'), { checked: false });
    await isi(kotak('07:40 sampai 08:20'), { checked: true });
    await tunggu(700);
    await tenang();
    assert.ok(ambil('piket-pengganti-o-9') || ambil('piket-pengganti-o-13'), 'daftar calon tetap tampil');
    assert.equal(terpilih(), undefined);
  });
});

describe('guru dan jam pelajaran dari server', () => {
  it('guru tanpa ID disaring, cadangan pegawai_id dipakai, jam tampil tanpa detik', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Tunjuk pengganti')[0]);
    await tekan(ambil('piket-guru-asal'));
    assert.doesNotMatch(teks(), /Tanpa Id/);
    assert.ok(ambil('piket-guru-asal-o-12'));
    await tekan(ambil('piket-guru-asal-o-7'));
    assert.match(teks(), /07:00 sampai 07:40/);
    assert.doesNotMatch(teks(), /07:00:00/);
  });

  for (const [status, kode, msg] of [[404, 'JADWAL_TIDAK_DITEMUKAN', 'Jadwal tidak ditemukan'], [409, 'HARI_LIBUR', 'Tanggal ini hari libur']]) {
    it(`pesan server ${kode} tampil`, async () => {
      await pasang(m.HalamanPenggantian);
      await tunjukLengkap();
      jawab[`post ${PENGGANTIAN}`] = () => tolak(status, { kode, msg });
      await tekan(simpanTunjuk());
      assert.ok(teks().includes(msg));
    });
  }
});

describe('jeda 429 penulisan', () => {
  it('tetap berlaku sesudah dialog ditutup dan dibuka lagi: tombol mati dan klik tidak mengirim', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Batalkan')[0]);
    jawab[`delete ${PENGGANTIAN}/k1`] = () => tolak(429, {}, { 'retry-after': '120' });
    await tekan(tombol('Ya, batalkan')[0]);
    assert.match(teks(), /Terlalu sering/);
    await tekan(tombol('Kembali')[0]);
    kirim.length = 0;
    await tekan(tombol('Batalkan')[0]);
    const simpan = badan().querySelectorAll('button').find((el) => /^Ya, batalkan \(1[12]\d detik\)$/.test(el.textContent));
    assert.ok(simpan, 'hitung mundur sisa jeda tampil pada dialog baru');
    assert.equal(props(simpan).disabled, true);
    await tekan(simpan);
    // Dipanggil langsung pun tidak mengirim.
    await aksi(() => props(simpan).onClick());
    await tenang();
    assert.deepEqual(kirim, []);
  });
});

describe('GET sesudah menulis', () => {
  // Tabel, rentang "Perlu pengganti", dan daftar perlunya: masing-masing sekali.
  const SEKALI = [PENGGANTIAN, PENGGANTIAN, PERLU];

  it('PUT: satu GET daftar dan satu GET perlu pengganti, tanpa kandidat', async () => {
    await pasang(m.HalamanPenggantian);
    await gantiDenganWati();
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.deepEqual(muatUlang().sort(), SEKALI);
  });

  it('DELETE: satu GET daftar dan satu GET perlu pengganti', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Batalkan')[0]);
    kirim.length = 0;
    await tekan(tombol('Ya, batalkan')[0]);
    assert.deepEqual(muatUlang().sort(), SEKALI);
  });

  it('bacaan yang dimulai sebelum tulis tidak dipakai sebagai hasil sesudahnya', async () => {
    await pasang(m.HalamanPenggantian);
    await gantiDenganWati();
    jawab[`get ${PENGGANTIAN}`] = () => new Promise(() => {});
    await aksi(() => { klienKueri.refetchQueries({ queryKey: ['guru-piket', 'u1', 'penggantian'] }); });
    jawab[`get ${PENGGANTIAN}`] = isiData([entri({ kelompok_id: 'k9', pengganti: { pegawai_id: 11, nama: 'Wati Baru' } })]);
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.deepEqual(muatUlang().sort(), SEKALI);
    assert.match(teks(), /Wati Baru/);
  });

  it('tunjuk di dalam rentang banyak hari: tepat satu GET rentang yang tampil', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Tanggal lain')[0]);
    await isi(ambil('ganti-dari'), { value: HARI_INI });
    await isi(ambil('ganti-sampai'), { value: tambahHari(HARI_INI, 6) });
    await tenang();
    await tunjukLengkap();
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.deepEqual(
      ke('get', PENGGANTIAN).map((k) => k[2].params).sort((a, b) => a.sampai.localeCompare(b.sampai)),
      [{ dari: HARI_INI, sampai: tambahHari(HARI_INI, 6) }, RENTANG_PERLU],
    );
    assert.equal(ambil('piket-alasan'), null);
  });

  it('tunjuk tanggal mendatang: jadwal tidak diminta ulang, rentang pindah, satu GET rentang baru', async () => {
    await pasang(m.HalamanPenggantian);
    // Rentang pilihan sendiri yang tidak memuat tanggal yang akan ditunjuk, lalu kembali ke "Hari ini".
    await tekan(tombol('Tanggal lain')[0]);
    await isi(ambil('ganti-dari'), { value: tambahHari(HARI_INI, -7) });
    await isi(ambil('ganti-sampai'), { value: tambahHari(HARI_INI, -1) });
    await tekan(tombol('Hari ini')[0]);
    await tenang();
    await isiTunjuk();
    await isi(ambil('piket-tanggal-ganti'), { value: LUSA });
    await tenang();
    assert.equal(ke('get', `${ADMIN}/jadwal-mapel`).length, 1);
    assert.match(teks(), /IX C/);
    await isi(kotak('11:00 sampai 11:40'), { checked: true });
    await tunggu(700);
    await tenang();
    await pilih('piket-pengganti', 11);
    // Penanda harian yang sudah lewat masa segarnya (dialog lama terbuka) tidak boleh membuat dua GET.
    const harian = ['guru-piket', 'u1', 'penggantian', LUSA, LUSA];
    await aksi(() => { klienKueri.setQueryData(harian, klienKueri.getQueryData(harian), { updatedAt: 1 }); });
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', PENGGANTIAN)[0][2], {
      tanggal: LUSA, jadwal_pelajaran_ids: ['f1'], pengganti_pegawai_id: 11,
    });
    assert.deepEqual(
      ke('get', PENGGANTIAN).map((k) => k[2].params).sort((a, b) => a.dari.localeCompare(b.dari)),
      [RENTANG_PERLU, { dari: LUSA, sampai: LUSA }],
    );
    assert.equal(props(ambil('ganti-dari'))['data-nilai'], LUSA);
  });

  it('tunjuk tanggal mendatang dari "Hari ini": daftar pindah ke rentang awal yang memuat tanggal itu', async () => {
    await pasang(m.HalamanPenggantian);
    await isiTunjuk();
    await isi(ambil('piket-tanggal-ganti'), { value: LUSA });
    await tenang();
    await isi(kotak('11:00 sampai 11:40'), { checked: true });
    await tunggu(700);
    await tenang();
    await pilih('piket-pengganti', 11);
    await tekan(simpanTunjuk());
    await tenang();
    assert.equal(ambil('ganti-dari').getAttribute('data-nilai'), tambahHari(HARI_INI, -7));
    assert.equal(ambil('ganti-sampai').getAttribute('data-nilai'), DUA_MINGGU);
  });

  for (const kode of ['ALASAN_TIDAK_COCOK', 'ALASAN_WAJIB', 'HARI_LIBUR', 'TANGGAL_DI_LUAR_BATAS', 'SEDANG_DIPROSES']) {
    it(`409 ${kode}: isian bermasalah, tidak ada yang dimuat ulang`, async () => {
      await pasang(m.HalamanPenggantian);
      await tunjukLengkap();
      jawab[`post ${PENGGANTIAN}`] = () => tolak(409, { kode, msg: kode });
      kirim.length = 0;
      await tekan(simpanTunjuk());
      assert.deepEqual(muatUlang(), []);
    });
  }
});

describe('hasil tidak pasti', () => {
  it('PUT putus jaringan: peringatan bertahan saat isian disentuh, daftar dimuat ulang', async () => {
    await pasang(m.HalamanPenggantian);
    await gantiDenganWati();
    jawab[`put ${PENGGANTIAN}/k1`] = putus;
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.match(teks(), TIDAK_PASTI);
    assert.ok(muatUlang().includes(PENGGANTIAN));
    await pilih('piket-pengganti', 11);
    assert.match(teks(), TIDAK_PASTI);
  });

  it('POST 200 berisi HTML: dialog tetap terbuka, tanpa pemberitahuan berhasil', async () => {
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    jawab[`post ${PENGGANTIAN}`] = async () => ({ data: '<html></html>' });
    await tekan(simpanTunjuk());
    assert.match(teks(), TIDAK_PASTI);
    assert.doesNotMatch(teks(), /Pengganti ditunjuk/);
    await isi(ambil('piket-alasan'), { value: 'ubah' });
    assert.match(teks(), TIDAK_PASTI);
  });

  it('cabut piket 500: dialog tetap terbuka dengan peringatan, daftar dimuat ulang', async () => {
    await pasang(m.HalamanJadwalPiket);
    await tekan(cabut()[0]);
    jawab[`delete ${ADMIN}/guru-piket/p1`] = () => tolak(500, {});
    kirim.length = 0;
    await tekan(tombol('Ya, cabut')[0]);
    assert.match(teks(), TIDAK_PASTI);
    assert.equal(tombol('Ya, cabut').length, 1);
    assert.deepEqual(muatUlang(), [`${ADMIN}/guru-piket`]);
  });
});

describe('teks daftar', () => {
  it('jumlah pengganti mendadak hanya pada baris aktif tanpa izin dan menyebut "aktif"', async () => {
    const berhalangan = { alasan_jenis: 'BERHALANGAN', jumlah_berhalangan_guru_asal: 2 };
    daftar = [
      entri(berhalangan),
      entri({ ...berhalangan, kelompok_id: 'k2', status: 'DIBATALKAN' }),
      entri({ kelompok_id: 'k3', jumlah_berhalangan_guru_asal: 2 }),
    ];
    await pasang(m.HalamanPenggantian);
    const MENDADAK = 'Pengganti ditunjuk mendadak untuk guru ini pada 2 penggantian aktif di rentang ini';
    assert.deepEqual((await rinciSemua()).map((r) => r.teks.includes(MENDADAK)), [true, false, false]);
  });

  it('label alasan mengikuti jenis izin pegawai', async () => {
    daftar = [
      entri({ kelompok_id: 'a', jenis_izin: 'Sakit', alasan: 'Demam tinggi' }),
      entri({ kelompok_id: 'b', jenis_izin: null }),
      entri({ kelompok_id: 'c', alasan_jenis: 'BERHALANGAN', jenis_izin: null, alasan: 'Ban bocor' }),
    ];
    await pasang(m.HalamanPenggantian);
    assert.doesNotMatch(teks(), /[Bb]erhalangan/);
    const hasil = await rinciSemua();
    assert.deepEqual(hasil.map((r) => [r.isi['Jenis alasan'], r.isi.Alasan]), [
      ['Sakit', 'Demam tinggi'], ['Izin', undefined], ['Tanpa izin (mendadak)', 'Ban bocor'],
    ]);
    for (const r of hasil) assert.doesNotMatch(r.teks, /[Bb]erhalangan/);
  });

  it('izin yang terisi mengalahkan BERHALANGAN, dan hitungan pengganti mendadak tidak ikut pada baris itu', async () => {
    daftar = [entri({ alasan_jenis: 'BERHALANGAN', jenis_izin: 'Sakit', alasan: 'Demam tinggi', jumlah_berhalangan_guru_asal: 2 })];
    await pasang(m.HalamanPenggantian);
    const r = await rinci(0);
    assert.deepEqual([r.isi['Jenis alasan'], r.isi.Alasan], ['Sakit', 'Demam tinggi']);
    assert.doesNotMatch(r.teks, /tanpa izin|Tanpa izin|ditunjuk mendadak/);
  });

  it('dipilih_oleh null tanpa "-", dan tanpa baris yang dapat diubah kolom Aksi tidak digambar', async () => {
    daftar = [entri({ status: 'DIBATALKAN', dipilih_oleh: null, peran_pemilih: 'ADMIN' })];
    await pasang(m.HalamanPenggantian);
    assert.deepEqual(
      badan().querySelectorAll('th').map((el) => el.textContent),
      ['Jam', 'Kelas', 'Guru tidak hadir', 'Diganti oleh', 'Status kelas'],
    );
    assert.deepEqual(
      badan().querySelectorAll('td').map((el) => el.textContent),
      ['09:00 sampai 09:40', 'VII A', 'Rahma', 'Sari', 'Dibatalkan'],
    );
    assert.equal((await rinci(0)).isi['Dipilih oleh'], 'admin sekolah');
  });
});

describe('alasan bagi Waka', () => {
  it('teks tidak dikirim: BERHALANGAN ditulis disembunyikan, IZIN tanpa baris alasan', async () => {
    daftar = [
      entri({ kelompok_id: 'a', alasan: null }),
      entri({ kelompok_id: 'b', jenis_izin: 'Sakit', alasan: null }),
      entri({ kelompok_id: 'c', alasan_jenis: 'BERHALANGAN', alasan: null }),
    ];
    await pasang(m.HalamanPenggantian, 'waka-kurikulum');
    assert.deepEqual(await alasan(), [['Izin', undefined], ['Sakit', undefined], ['Tanpa izin (mendadak)', 'Disembunyikan']]);
  });

  it('admin yang menerima teks tetap melihat teksnya', async () => {
    daftar = [
      entri({ kelompok_id: 'a', alasan: 'Rapat dinas' }),
      entri({ kelompok_id: 'c', alasan_jenis: 'BERHALANGAN', alasan: 'Ban bocor' }),
    ];
    await pasang(m.HalamanPenggantian);
    assert.deepEqual(await alasan(), [['Izin', 'Rapat dinas'], ['Tanpa izin (mendadak)', 'Ban bocor']]);
    assert.doesNotMatch(teks(), /Disembunyikan/);
  });
});

describe('peran Waka pada daftar', () => {
  it('pemilih dan sebab batal WAKA berlabel Waka Kurikulum; nilai tak dikenal seperti ADMIN', async () => {
    daftar = [
      entri({ kelompok_id: 'a', peran_pemilih: 'WAKA' }),
      entri({ kelompok_id: 'b', peran_pemilih: 'WAKA', dipilih_oleh: null, status: 'DIBATALKAN', sebab_batal: 'WAKA' }),
      entri({ kelompok_id: 'c', peran_pemilih: 'NILAI_BARU', dipilih_oleh: null, status: 'DIBATALKAN', sebab_batal: 'NILAI_BARU' }),
    ];
    await pasang(m.HalamanPenggantian);
    assert.deepEqual((await rinciSemua()).map((r) => [r.isi['Dipilih oleh'], r.isi['Sebab batal']]), [
      ['Budi (Waka Kurikulum)', undefined],
      ['Waka Kurikulum', 'Dibatalkan Waka Kurikulum'],
      ['admin sekolah', 'Dibatalkan admin sekolah'],
    ]);
  });
});

describe('nama bergelar', () => {
  const RETNO = 'Retno, S.Pd.';
  const ARIF = 'Arif, S.Pd.';

  it('keterangan dialog ganti dan pemberitahuan tunjuk tanpa titik ganda', async () => {
    daftar = [entri({ pengganti: { pegawai_id: 9, nama: ARIF }, guru_asal: { pegawai_id: 7, nama: RETNO } })];
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Ganti')[0]);
    assert.match(teks(), /Pengganti sekarang Arif, S\.Pd\./);
    assert.doesNotMatch(teks(), /S\.Pd\.\./);
    await tekan(tombol('Batal')[0]);

    await tunjukLengkap();
    jawab[`post ${PENGGANTIAN}`] = isiData({ kelompok_id: 'k9', pengganti: { nama: ARIF }, guru_asal: { nama: RETNO }, dilewati_terisi: ['j2'] });
    await tekan(simpanTunjuk());
    assert.match(teks(), /Arif, S\.Pd\. menggantikan Retno, S\.Pd\. 1 jam pelajaran dilewati/);
    assert.doesNotMatch(teks(), /S\.Pd\.\./);
  });
});

const butuh = (ubah = {}) => ({
  tanggal: HARI_INI, guru_asal: { pegawai_id: 7, nama: 'Rahma' }, jenis_izin: 'Sakit', jadwal_ids: ['j1', 'j2'],
  jam_mulai: '07:00:00', jam_selesai: '08:20:00', jumlah_jam: 2, kelas: 'VII A', mata_pelajaran: 'IPA', ...ubah,
});
const SESI = `${ADMIN}/monitoring/sesi`;
const bukaTunjuk = async (guruId = 7) => {
  await tekan(tombol('Tunjuk pengganti')[0]);
  await pilih('piket-guru-asal', guruId);
};
const sesiDiminta = () => ke('get', SESI).map((k) => k[2].params);

describe('jam guru pada dialog tunjuk mengikuti sesi server', () => {
  // Server menilai kalender: tanggal yang memakai jadwal hari lain atau jadwal khusus tetap memberi jamnya.
  it('jam dari jadwal hari lain tampil', async () => {
    sesiPerTanggal[HARI_INI] = [blok(['f1'], '11:00', '11:40')];
    await pasang(m.HalamanPenggantian);
    await bukaTunjuk();
    assert.ok(kotak('11:00 sampai 11:40'), teks());
    assert.equal(kotak('07:00 sampai 07:40'), undefined);
  });

  it('sesi diminta sekali per tanggal: ganti guru dan kembali ke tanggal lama tidak meminta ulang', async () => {
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Tunjuk pengganti')[0]);
    assert.deepEqual(sesiDiminta(), [], 'tanpa guru tidak diminta');
    await pilih('piket-guru-asal', 7);
    await pilih('piket-guru-asal', 12);
    assert.match(teks(), /VIII B/, 'jam di luar jadwal guru memakai keterangan sesi');
    await pilih('piket-guru-asal', 7);
    assert.deepEqual(sesiDiminta(), [{ tanggal: HARI_INI }]);
    await isi(ambil('piket-tanggal-ganti'), { value: LUSA });
    await tenang();
    await isi(ambil('piket-tanggal-ganti'), { value: HARI_INI });
    await tenang();
    assert.deepEqual(sesiDiminta(), [{ tanggal: HARI_INI }, { tanggal: LUSA }]);
  });

  it('selagi sesi dimuat tidak ditulis kosong', async () => {
    jawab[`get ${SESI}`] = () => new Promise(() => {});
    await pasang(m.HalamanPenggantian);
    await bukaTunjuk();
    assert.match(teks(), /Memuat jam pelajaran/);
    assert.doesNotMatch(teks(), /Tidak ada jam pelajaran guru ini/);
  });

  it('galat sesi tampil dengan Coba lagi', async () => {
    jawab[`get ${SESI}`] = () => tolak(400, { msg: 'Sesi gagal dimuat.' });
    await pasang(m.HalamanPenggantian);
    await bukaTunjuk();
    assert.match(teks(), /Sesi gagal dimuat\./);
    assert.equal(kotak('07:00 sampai 07:40'), undefined);
    delete jawab[`get ${SESI}`];
    await tekan(tombol('Coba lagi')[0]);
    assert.ok(kotak('07:00 sampai 07:40'));
  });

  it('jawaban sesi berbentuk asing tidak dibaca sebagai tidak ada jam', async () => {
    jawab[`get ${SESI}`] = async () => ({ data: '<html></html>' });
    await pasang(m.HalamanPenggantian);
    await bukaTunjuk();
    assert.match(teks(), /Jawaban server tidak dikenali\./);
    assert.doesNotMatch(teks(), /Tidak ada jam pelajaran guru ini/);
  });

  it('hari libur dan tanggal tanpa jam guru itu punya keterangan', async () => {
    jawab[`get ${SESI}`] = async ({ params }) => (params.tanggal === HARI_INI
      ? jawabSesi([], { keadaan: 'libur', keterangan_libur: 'Maulid Nabi' })
      : jawabSesi([BLOK_LAIN]));
    await pasang(m.HalamanPenggantian);
    await bukaTunjuk();
    assert.match(teks(), /Tanggal ini libur \(Maulid Nabi\)\. Tidak ada jam pelajaran\./);
    await isi(ambil('piket-tanggal-ganti'), { value: LUSA });
    await tenang();
    assert.match(teks(), /Tidak ada jam pelajaran guru ini pada tanggal itu\./);
    assert.doesNotMatch(teks(), /libur \(/);
  });
});

describe('daftar guru dan calon pada dialog', () => {
  const butir = (id) => ambil(id).textContent;

  it('guru yang tidak hadir: jumlah jam hari itu dari satu permintaan sesi; yang tidak mengajar tidak bisa dipilih', async () => {
    sesiPerTanggal[HARI_INI] = [blok(['j1', 'j2'], '07:00', '08:20', { guru: { pegawai_id: 7, nama: 'Rahma', alasan: 'sakit' } })];
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Tunjuk pengganti')[0]);
    await tekan(ambil('piket-guru-asal'));
    assert.equal(butir('piket-guru-asal-o-7'), 'Rahma2 jam pelajaran hari ituSakit');
    assert.equal(butir('piket-guru-asal-o-12'), 'CadanganTidak mengajar hari itu');
    assert.equal(props(ambil('piket-guru-asal-o-12')).disabled, true);
    assert.deepEqual(sesiDiminta(), [{ tanggal: HARI_INI }]);
  });

  it('tanda Piket digabung dari GET /guru-piket, satu permintaan berapa pun calonnya', async () => {
    piket = [{ id: 'p2', pegawai_id: 11, nama: 'Wati', hari_iso: null, tanggal: HARI_INI, catatan: null }];
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Ganti')[0]);
    await tunggu(700);
    await tenang();
    assert.match(butir('piket-pengganti-o-11'), /Piket$/);
    assert.equal(ke('get', `${ADMIN}/guru-piket`).length, 1);
    piket = [];
  });
});

describe('tinjauan dialog tunjuk dan halaman', () => {
  // Kalender diubah sesudah daftar "Perlu pengganti" dibaca: barisnya lama, sesi tanggal itu baru.
  it('sesi menyatakan libur: jam dari baris lama tidak tampil dan kandidat tidak diminta', async () => {
    perlu = [butuh()];
    jawab[`get ${SESI}`] = async () => jawabSesi([], { keadaan: 'libur', keterangan_libur: 'Maulid Nabi' });
    await pasang(m.HalamanPenggantian);
    await pilihPertama();
    await tunggu(700);
    await tenang();
    assert.match(teks(), /Tanggal ini libur \(Maulid Nabi\)\. Tidak ada jam pelajaran\./);
    assert.equal(kotak('07:00 sampai 07:40'), undefined);
    assert.equal(kotak('07:40 sampai 08:20'), undefined);
    assert.equal(ke('get', KANDIDAT).length, 0);
    await tekan(simpanTunjuk());
    assert.equal(ke('post', PENGGANTIAN).length, 0);
    assert.match(teks(), /Pilih minimal satu jam pelajaran\./);
  });

  it('dua jam satu blok tanpa rincian jadwal dapat dibedakan dan dipilih sendiri-sendiri', async () => {
    sesiPerTanggal[HARI_INI] = [blok(['n1', 'n2'], '07:00', '08:20')];
    await pasang(m.HalamanPenggantian);
    await bukaTunjuk();
    assert.ok(kotak('07:00 sampai 08:20 (jam 1 dari 2)'), teks());
    await isi(kotak('07:00 sampai 08:20 (jam 2 dari 2)'), { checked: true });
    await tunggu(700);
    await tenang();
    assert.deepEqual(ke('get', KANDIDAT).map((k) => k[2].params.jadwal_ids), ['n2']);
  });

  it('pengantar halaman menyebut Waka Kurikulum', async () => {
    await pasang(m.HalamanPenggantian);
    assert.match(teks(), /dipilih guru piket, admin sekolah, atau Waka Kurikulum\./);
  });
});

const kosongKarena = (alasan) => async () => ({ data: { data: [], meta: { ...RENTANG_PERLU, alasan_kosong: alasan } } });
const pilihPertama = async () => { await tekan(tombol('Pilih pengganti')[0]); };

describe('perlu pengganti', () => {
  it('baris memuat tanggal berhari, guru, jenis izin, jam, jumlah jam, kelas, dan mata pelajaran', async () => {
    perlu = [butuh(), butuh({ tanggal: LUSA, jenis_izin: 'Izin', jadwal_ids: ['f1'], jumlah_jam: 1, kelas: 'IX C' })];
    await pasang(m.HalamanPenggantian);
    const hari = badan().querySelectorAll('div').filter((el) => el.getAttribute('data-tanggal'));
    assert.deepEqual(hari.map((el) => el.getAttribute('data-tanggal')), [HARI_INI, LUSA]);
    assert.equal(tombol('Pilih pengganti').length, 2);
    const [kini, lusa] = hari.map((el) => el.textContent);
    for (const bagian of ['Hari ini, ', NAMA_HARI, 'Rahma', 'Sakit', '07:00', 'sampai 08:20', '2 jam pelajaran', 'VII A', 'IPA']) {
      assert.ok(kini.includes(bagian), `${bagian} pada ${kini}`);
    }
    assert.ok(lusa.includes(HARI[hariIso(LUSA)]));
    assert.ok(lusa.includes('Izin'));
    assert.ok(lusa.includes('IX C'));
    assert.equal(ke('get', PERLU).length, 1, 'satu permintaan berapa pun barisnya');
    assert.equal(ke('get', `${ADMIN}/jadwal-mapel`).length, 0);
  });

  it('"Pilih pengganti" membuka dialog dengan tanggal, guru, dan jam terisi, lalu daftar dimuat ulang', async () => {
    perlu = [butuh()];
    await pasang(m.HalamanPenggantian);
    kirim.length = 0;
    await pilihPertama();
    assert.equal(ambil('piket-subjek').textContent, 'VII A, IPA07:00 sampai 08:20, menggantikan Rahma');
    assert.ok(teks().includes(formatTanggal(HARI_INI)));
    await tunggu(700);
    await tenang();
    assert.deepEqual(ke('get', KANDIDAT).map((k) => k[2].params), [{ jadwal_ids: 'j1,j2', tanggal: HARI_INI }]);
    await pilih('piket-pengganti', 11);
    perlu.length = 0;
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', PENGGANTIAN)[0][2], {
      tanggal: HARI_INI, jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 11,
    });
    assert.equal(ke('get', PERLU).length, 1);
    assert.equal(tombol('Pilih pengganti').length, 0);
    assert.match(teks(), /Tidak ada jam yang belum ditunjuk penggantinya/);
  });

  it('baris tanggal mendatang mengisi tanggal dan jamnya; guru di luar dropdown tetap bernama', async () => {
    perlu = [butuh({ tanggal: LUSA, jadwal_ids: ['f1'], guru_asal: { pegawai_id: 30, nama: 'Yanti' } })];
    await pasang(m.HalamanPenggantian);
    await pilihPertama();
    assert.match(ambil('piket-subjek').textContent, /menggantikan Yanti$/);
    assert.ok(teks().includes(formatTanggal(LUSA)));
    await tunggu(700);
    await tenang();
    assert.deepEqual(ke('get', KANDIDAT).map((k) => k[2].params), [{ jadwal_ids: 'f1', tanggal: LUSA }]);
  });

  // Server menilai jam menurut kalender sekolah (mis. hari yang memakai jadwal hari lain), bukan nama hari tanggalnya.
  it('jam dari baris tetap terkirim walau nama harinya lain dari tanggalnya', async () => {
    perlu = [butuh({ jadwal_ids: ['f1'], jumlah_jam: 1 })];
    await pasang(m.HalamanPenggantian);
    await pilihPertama();
    await tunggu(700);
    await tenang();
    await pilih('piket-pengganti', 11);
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', PENGGANTIAN)[0][2].jadwal_pelajaran_ids, ['f1']);
  });

  it('jam dari baris tidak dimatikan oleh daftar penggantian di layar', async () => {
    daftar = [entri({ jadwal_ids: ['j1'], pengganti: { pegawai_id: 13, nama: 'Tono' } })];
    perlu = [butuh()];
    await pasang(m.HalamanPenggantian);
    await pilihPertama();
    assert.doesNotMatch(teks(), /Sudah diganti Tono/);
    await tunggu(700);
    await tenang();
    await pilih('piket-pengganti', 11);
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', PENGGANTIAN)[0][2].jadwal_pelajaran_ids, ['j1', 'j2']);
  });

  it('"Tunjuk pengganti" manual tetap kosong sesudah dialog dari baris ditutup', async () => {
    perlu = [butuh()];
    await pasang(m.HalamanPenggantian);
    await pilihPertama();
    await tekan(tombol('Batal')[0]);
    await tekan(tombol('Tunjuk pengganti')[0]);
    assert.match(ambil('piket-guru-asal').textContent, /Pilih guru/);
    assert.match(teks(), /Pilih guru yang digantikan untuk melihat jam pelajarannya/);
  });

  for (const [alasan, pola] of [
    ['TIDAK_ADA_SEMESTER', /Belum ada semester aktif/], ['LIBUR', /Sekolah libur/],
    ['TIDAK_PERLU', /Tidak ada jam yang belum ditunjuk penggantinya/], ['NILAI_BARU', /Tidak ada jam yang belum ditunjuk penggantinya/],
  ]) {
    it(`kosong ${alasan}`, async () => {
      jawab[`get ${PERLU}`] = kosongKarena(alasan);
      await pasang(m.HalamanPenggantian);
      assert.match(teks(), pola);
    });
  }

  it('galat menampilkan pesan dan Coba lagi yang memuat ulang', async () => {
    jawab[`get ${PERLU}`] = () => tolak(400, { msg: 'Daftar perlu pengganti gagal.' });
    await pasang(m.HalamanPenggantian);
    assert.match(teks(), /Daftar perlu pengganti gagal\./);
    delete jawab[`get ${PERLU}`];
    perlu = [butuh()];
    await tekan(tombol('Coba lagi')[0]);
    assert.equal(tombol('Pilih pengganti').length, 1);
  });

  it('server lama (404): bagian disembunyikan tanpa galat, daftar penggantian tetap ada', async () => {
    jawab[`get ${PERLU}`] = () => tolak(404, { msg: 'Not Found' });
    await pasang(m.HalamanPenggantian);
    assert.doesNotMatch(teks(), /Perlu pengganti|Not Found/);
    assert.equal(tombol('Coba lagi').length, 0);
    assert.match(teks(), /Daftar penggantian/);
    assert.equal(ke('get', PENGGANTIAN).length, 1, 'tanpa daftar perlu, rentangnya tidak dibaca');
  });

  it('dimuat ulang sesudah kirim yang hasilnya tidak pasti', async () => {
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    jawab[`post ${PENGGANTIAN}`] = putus;
    kirim.length = 0;
    await tekan(simpanTunjuk());
    assert.match(teks(), TIDAK_PASTI);
    assert.equal(ke('get', PERLU).length, 1);
  });

  it('sekolah atau akun berganti: baris dan dialog lama hilang', async () => {
    perlu = [butuh()];
    await pasang(m.HalamanPenggantian);
    await pilihPertama();
    for (const isiBaru of [{ sekolahId: 's2' }, { userId: 'u2' }]) {
      jawab[`get ${PERLU}`] = () => new Promise(() => {});
      await aksi(() => toko.dispatch({ type: 'ganti', isi: isiBaru }));
      await tenang();
      assert.equal(tombol('Pilih pengganti').length, 0);
      assert.equal(ambil('piket-subjek'), null);
    }
  });

  it('portal Waka: jalur yang sama, baris tampil, dan dialog terisi', async () => {
    perlu = [butuh()];
    await pasang(m.HalamanPenggantian, 'waka-kurikulum');
    assert.equal(ke('get', PERLU).length, 1);
    await pilihPertama();
    assert.match(ambil('piket-subjek').textContent, /menggantikan Rahma$/);
  });
});

describe('alasan mengikuti keadaan guru yang digantikan', () => {
  const kandidatDengan = (guruAsal) => async () => ({ data: { data: [SARI, WATI], ...(guruAsal && { guru_asal: guruAsal }) } });

  it('tidak berizin: wajib 5 sampai 300 huruf', async () => {
    jawab[`get ${KANDIDAT}`] = kandidatDengan({ pegawai_id: 7, berizin: false, jenis_izin: null });
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    assert.match(teks(), /Alasan \(wajib\)/);
    assert.equal(props(ambil('piket-alasan'))['aria-required'], true);
    await isi(ambil('piket-alasan'), { value: 'abcd' });
    await tekan(simpanTunjuk());
    assert.match(teks(), /Alasan wajib diisi, 5 sampai 300 karakter\./);
    assert.equal(ke('post', PENGGANTIAN).length, 0);
    await isi(ambil('piket-alasan'), { value: 'Rapat dinas' });
    await tekan(simpanTunjuk());
    assert.equal(ke('post', PENGGANTIAN)[0][2].alasan, 'Rapat dinas');
  });

  it('berizin: opsional dan terkirim tanpa alasan', async () => {
    jawab[`get ${KANDIDAT}`] = kandidatDengan({ pegawai_id: 7, berizin: true, jenis_izin: 'Sakit' });
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    assert.match(teks(), /Alasan \(opsional\)/);
    await isi(ambil('piket-alasan'), { value: 'abcd' });
    await tekan(simpanTunjuk());
    assert.match(teks(), /Alasan paling sedikit 5 karakter, atau dikosongkan\./);
    assert.equal(ke('post', PENGGANTIAN).length, 0);
    await isi(ambil('piket-alasan'), { value: '' });
    await tekan(simpanTunjuk());
    assert.deepEqual(ke('post', PENGGANTIAN)[0][2], {
      tanggal: HARI_INI, jadwal_pelajaran_ids: ['j1', 'j2'], pengganti_pegawai_id: 11,
    });
  });

  it('server lama tanpa guru_asal: web tidak mewajibkan dan pesan penolakan server tampil', async () => {
    await pasang(m.HalamanPenggantian);
    await tunjukLengkap();
    assert.doesNotMatch(teks(), /Alasan \(wajib\)|Alasan \(opsional\)/);
    jawab[`post ${PENGGANTIAN}`] = () => tolak(409, { kode: 'ALASAN_WAJIB', msg: 'Alasan wajib karena guru tidak berizin' });
    await tekan(simpanTunjuk());
    assert.equal(ke('post', PENGGANTIAN).length, 1);
    assert.match(teks(), /Alasan wajib karena guru tidak berizin/);
  });
});

describe('pengganti yang ditunjuk tetapi tidak tersedia', () => {
  const NOL = /Tidak ada penggantian aktif yang penggantinya tidak tersedia\./;
  const bermasalah = (ubah = {}) => entri({ kelompok_id: 'x1', tanggal: LUSA, pengganti_tidak_tersedia: true, ...ubah });
  const tabel = () => badan().querySelector('[aria-label="Penggantian dengan pengganti tidak tersedia"]');
  let luas;
  /** Daftar pada rentang "Perlu pengganti" dibedakan dari daftar tabel (hari ini). */
  const jawabRentang = (isiLuas) => ({ params }) => (params.sampai === DUA_MINGGU ? isiLuas() : { data: { data: daftar } });
  beforeEach(() => {
    luas = [];
    jawab[`get ${PENGGANTIAN}`] = jawabRentang(() => ({ data: { data: luas } }));
  });

  it('menghitung yang aktif dan tidak tersedia pada rentang meta, dengan satu permintaan', async () => {
    const meta = { dari: HARI_INI, sampai: LUSA };
    jawab[`get ${PERLU}`] = async () => ({ data: { data: [], meta } });
    const isiRentang = [
      bermasalah(),
      bermasalah({ kelompok_id: 'x2', terisi: true, guru_asal: { pegawai_id: 30, nama: 'Dewi' } }),
      entri({ kelompok_id: 'x3', status: 'DIBATALKAN', pengganti_tidak_tersedia: true, guru_asal: { pegawai_id: 31, nama: 'Batal' } }),
      entri({ kelompok_id: 'x4', pengganti_tidak_tersedia: false, guru_asal: { pegawai_id: 32, nama: 'Aman' } }),
    ];
    jawab[`get ${PENGGANTIAN}`] = ({ params }) => ({ data: { data: params.sampai === LUSA ? isiRentang : daftar } });
    await pasang(m.HalamanPenggantian);
    assert.deepEqual(ke('get', PENGGANTIAN).filter((k) => k[2].params.sampai === LUSA).map((k) => k[2].params), [meta]);
    assert.match(teks(), /2 penggantian aktif, penggantinya tidak tersedia/);
    const isiTabel = tabel().textContent;
    for (const bagian of [HARI[hariIso(LUSA)], 'Rahma', 'Sari', '09:00 sampai 09:40', 'Dewi', 'VII A']) {
      assert.ok(isiTabel.includes(bagian), `${bagian} pada ${isiTabel}`);
    }
    assert.doesNotMatch(isiTabel, /Batal(?!kan)|Aman/);
    // Aturan Ganti sama dengan tabel: yang sudah diisi tidak ditawarkan.
    assert.equal(tabel().querySelectorAll('button').filter((el) => el.textContent === 'Ganti').length, 1);
    assert.match(teks(), /Tidak ada jam yang belum ditunjuk penggantinya/);
  });

  it('Ganti memakai dialog yang sama, lalu jumlahnya dimuat ulang', async () => {
    luas = [bermasalah()];
    await pasang(m.HalamanPenggantian);
    assert.match(teks(), /1 penggantian aktif, penggantinya tidak tersedia/);
    await tekan(tabel().querySelectorAll('button').find((el) => el.textContent === 'Ganti'));
    assert.match(teks(), /Pengganti sekarang Sari/);
    await pilih('piket-pengganti', 11);
    luas = [];
    kirim.length = 0;
    await tekan(tombol('Simpan pengganti')[0]);
    assert.deepEqual(ke('put', `${PENGGANTIAN}/x1`).map((k) => k[2]), [{ pengganti_pegawai_id: 11 }]);
    assert.equal(ke('get', PENGGANTIAN).filter((k) => k[2].params.sampai === DUA_MINGGU).length, 1);
    assert.match(teks(), NOL);
  });

  it('sesudah dibatalkan dari tabel, jumlahnya ikut dimuat ulang', async () => {
    luas = [bermasalah()];
    await pasang(m.HalamanPenggantian);
    await tekan(tombol('Batalkan')[0]);
    luas = [];
    await tekan(tombol('Ya, batalkan')[0]);
    assert.match(teks(), NOL);
  });

  it('selagi dimuat tidak ditulis nol', async () => {
    jawab[`get ${PENGGANTIAN}`] = jawabRentang(() => new Promise(() => {}));
    await pasang(m.HalamanPenggantian);
    assert.match(teks(), /Memeriksa ketersediaan pengganti\./);
    assert.doesNotMatch(teks(), NOL);
  });

  it('gagal dimuat tidak terbaca sebagai nol, dan Coba lagi memuatnya', async () => {
    jawab[`get ${PENGGANTIAN}`] = jawabRentang(() => tolak(400, { msg: 'Gagal uji.' }));
    await pasang(m.HalamanPenggantian);
    assert.match(teks(), /Ketersediaan pengganti belum dapat diperiksa\. Gagal uji\./);
    assert.doesNotMatch(teks(), NOL);
    jawab[`get ${PENGGANTIAN}`] = jawabRentang(() => ({ data: { data: [] } }));
    await tekan(tombol('Coba lagi')[0]);
    assert.match(teks(), NOL);
    assert.doesNotMatch(teks(), /belum dapat diperiksa/);
  });

  it('nol yang lama tidak dipertahankan bila muat ulang gagal', async () => {
    await pasang(m.HalamanPenggantian);
    assert.match(teks(), NOL);
    jawab[`get ${PENGGANTIAN}`] = jawabRentang(() => tolak(400, { msg: 'Gagal uji.' }));
    await aksi(() => { klienKueri.refetchQueries({ queryKey: ['guru-piket', 'u1', 'penggantian'] }); });
    await tenang();
    assert.doesNotMatch(teks(), NOL);
    assert.match(teks(), /Ketersediaan pengganti belum dapat diperiksa/);
  });
});

describe('batas waktu Ganti dan Pilih pengganti', () => {
  const ada = () => ['Ganti', 'Pilih pengganti', 'Batalkan'].map((nama) => tombol(nama).length > 0);

  for (const portal of ['admin-sekolah', 'waka-kurikulum']) {
    it(`${portal}: tombol hilang saat batas lewat, tanpa muat ulang dan tanpa permintaan`, async () => {
      mock.timers.setTime(pukul('18:59'));
      perlu = [butuh()];
      await pasang(m.HalamanPenggantian, portal);
      assert.deepEqual(ada(), [true, true, true]);
      kirim.length = 0;
      await aksi(() => mock.timers.tick(3 * 60_000));
      await tenang();
      // Batalkan tidak dibatasi server dengan jam, jadi aturannya tidak berubah.
      assert.deepEqual(ada(), [false, false, true]);
      assert.deepEqual(kirim, []);
    });
  }

  it('jam selesai sesudah 18.50: batasnya jam selesai tambah 10 menit', async () => {
    mock.timers.setTime(pukul('19:05'));
    daftar = [entri({ jam_mulai: '18:20:00', jam_selesai: '19:00:00' })];
    perlu = [butuh()];
    await pasang(m.HalamanPenggantian);
    assert.deepEqual(ada(), [true, false, true]);
  });
});
