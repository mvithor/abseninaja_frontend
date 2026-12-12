// Halaman verifikasi dokumen publik: React DOM klien SUNGGUHAN di atas DOM mini (utils/ujiDom.js), router memori, hook dan
// klien API sungguhan. Yang ditiru hanya MUI, ikon, dan lapisan jaringan (`klien.get`). Membuktikan: satu GET per tampilan
// (termasuk StrictMode), fragmen dikosongkan dan kode tidak bocor, tombol terkunci, hitung mundur 429, dan fokus ke hasil.
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { pasangDomUji } from '../../utils/ujiDom.js';
import { AKAR_SRC, bundelUji } from '../../apps/verifikasi-dokumen/bundelUji.js';

const MUI_TIRUAN = `
const React = require('react');
const ATRIBUT = /^(id|role|hidden|tabIndex|href|disabled|type|noValidate)$|^(data|aria)-/;
const gudang = new Map();
const buat = (nama) => {
  if (!gudang.has(nama)) {
    const K = React.forwardRef(function Tiruan(props, ref) {
      const atribut = Object.fromEntries(Object.entries(props).filter(([k]) => ATRIBUT.test(k)));
      if (nama === 'TextField') {
        globalThis.__bidang = props;
        const h = props.slotProps?.htmlInput ?? {};
        return React.createElement('div', { 'data-mui': nama },
          React.createElement('label', null, props.label),
          React.createElement('input', { value: props.value, onChange: props.onChange, autoComplete: h.autoComplete, maxLength: h.maxLength, 'data-ac-root': props.autoComplete, ref }),
          React.createElement('p', null, props.helperText));
      }
      if (nama === 'CircularProgress') return React.createElement('span', { ...atribut, 'data-mui': nama });
      const tipe = typeof props.component === 'string' ? props.component : (nama === 'Button' ? 'button' : 'div');
      const aksi = {};
      if (props.onClick) aksi.onClick = props.onClick;
      if (props.onSubmit) aksi.onSubmit = props.onSubmit;
      return React.createElement(tipe, { ...atribut, ...aksi, 'data-mui': nama, ref }, props.children);
    });
    K.displayName = nama;
    gudang.set(nama, K);
  }
  return gudang.get(nama);
};
const proksi = new Proxy(Function.prototype, {
  get: (sasaran, kunci) => {
    if (typeof kunci !== 'string' || kunci in sasaran) return sasaran[kunci];
    if (kunci === '__esModule') return undefined;
    return buat(kunci);
  },
});
const modul = function modul() {};
Object.setPrototypeOf(modul, proksi);
module.exports = modul;
`;
const plugin = {
  name: 'tiruan-mui',
  setup(b) {
    b.onResolve({ filter: /^(@mui\/|@tabler\/)/ }, () => ({ path: 'mui', namespace: 'tiruan' }));
    b.onLoad({ filter: /.*/, namespace: 'tiruan' }, () => ({ contents: MUI_TIRUAN, loader: 'js', resolveDir: AKAR_SRC }));
  },
};

let m;
before(async () => {
  m = await bundelUji(`
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import { createMemoryRouter, RouterProvider } from 'react-router-dom';
    import VerifikasiDokumen from 'src/views/verifikasi-dokumen/VerifikasiDokumen.jsx';
    import { tenggatVerifikasi } from 'src/apps/verifikasi-dokumen/tenggatVerifikasi.js';
    const klien = { get: (...a) => globalThis.__klien.get(...a) };
    const Halaman = () => React.createElement(VerifikasiDokumen, { klien });
    const Hilang = () => React.createElement('div', null, 'HALAMAN-404');
    export { React, createRoot, createMemoryRouter, RouterProvider, Halaman, Hilang, tenggatVerifikasi };
  `, { plugins: [plugin] });
});

const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';
const KODE = 'ABCD-EFGH-JKMN';
const KODE_POLOS = 'ABCDEFGHJKMN';
const jawabDokumen = (status = 'VALID', ubah = {}) => ({
  status: 200,
  headers: {},
  data: {
    data: {
      status, jenis: 'JURNAL_KBM_SEMESTER', jenis_label: 'Jurnal Kegiatan Belajar Mengajar satu semester', judul: 'Jurnal KBM Matematika Kelas VII A',
      sekolah: { nama: 'SMP Negeri Uji' }, periode: { mulai: '2026-08-03', selesai: '2026-12-18' }, diterbitkan_pada: '2026-12-12T07:32:00.000Z',
      penerbit: { nama: 'Budi Penerbit', jabatan: 'Guru' }, ...ubah,
    },
  },
});
const tunggu = (ms = 25) => new Promise((r) => { setTimeout(r, ms); });

let dom;
let lingkungan;
let log;
const pasangUrl = (pathname, hash = '') => {
  const lokasi = { pathname, search: '', hash };
  const riwayat = { state: { idx: 3, key: 'k' }, panggilan: [] };
  riwayat.replaceState = (state, judul, url) => {
    riwayat.panggilan.push({ state, judul, url });
    const baru = new URL(url, 'http://uji.test');
    lokasi.pathname = baru.pathname;
    lokasi.search = baru.search;
    lokasi.hash = baru.hash;
    riwayat.state = state;
  };
  window.location = lokasi;
  window.history = riwayat;
  return { lokasi, riwayat };
};

beforeEach(() => {
  dom = pasangDomUji();
  document.title = 'Judul Lama';
  m.tenggatVerifikasi.bersihkan();
  log = [];
  for (const nama of ['log', 'info', 'warn', 'error', 'debug']) {
    mock.method(console, nama, (...a) => { log.push(a.map(String).join(' ')); });
  }
});
afterEach(() => {
  lingkungan?.bongkar();
  lingkungan = null;
  mock.timers.reset();
  mock.restoreAll();
  dom?.lepas();
});
after(() => { m.tenggatVerifikasi.bersihkan(); });

function jalan(node, cocok) {
  const hasil = [];
  const telusuri = (n) => n.childNodes.forEach((c) => { if (c.nodeType === 1) { if (cocok(c)) hasil.push(c); telusuri(c); } });
  telusuri(node);
  return hasil;
}
const tag = (nama) => jalan(dom.akar, (e) => e.tagName === nama.toUpperCase());

/** `jawab(params, nomorPanggilan, signal)` memprogram jaringan; mengembalikan respons atau melempar. */
function pasang({ hash = `#kode=${KODE_POLOS.toLowerCase()}`, jawab, strict = false, nomor = NOMOR, awalAda = true } = {}) {
  const url = pasangUrl(`/verifikasi/${nomor}`, hash);
  const panggilan = [];
  globalThis.__klien = {
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params, signal: opsi?.signal });
      const isi = await jawab(opsi?.params, panggilan.length, opsi?.signal);
      if (isi instanceof Error) throw isi;
      return isi;
    },
  };
  const router = m.createMemoryRouter([
    { path: '/verifikasi/:nomor', element: m.React.createElement(m.Halaman) },
    { path: '*', element: m.React.createElement(m.Hilang) },
  ], { initialEntries: awalAda ? [`/verifikasi/${nomor}`] : ['/verifikasi'] });
  const akar = m.createRoot(dom.akar);
  const isi = m.React.createElement(m.RouterProvider, { router });
  akar.render(strict ? m.React.createElement(m.React.StrictMode, null, isi) : isi);
  lingkungan = {
    ...url, panggilan, router,
    teks: () => dom.akar.textContent,
    bongkar: () => { akar.unmount(); },
  };
  return lingkungan;
}

const judulAktif = () => document.activeElement;
const tombol = () => tag('button')[0];
const kirimForm = () => tag('form')[0].kirim({ type: 'submit', bubbles: true });
const ketik = (teks) => globalThis.__bidang.onChange({ target: { value: teks } });
const semuaTeksDokumen = () => `${dom.akar.textContent}\n${document.title}\n${jalan(document.documentElement, () => true).map((e) => [...e.atribut.values()].join(' ')).join('\n')}`;

describe('fragmen, satu GET, dan privasi kode', () => {
  it('kode di fragmen: satu GET dengan kode 4-4-4, fragmen dikosongkan, kode tidak ada di DOM, judul, atau konsol', async () => {
    const l = pasang({ jawab: () => jawabDokumen() });
    await tunggu();
    assert.equal(l.panggilan.length, 1);
    assert.equal(l.panggilan[0].jalur, `/api/v1/public/verifikasi-dokumen/${NOMOR}`);
    assert.deepEqual(l.panggilan[0].params, { kode: KODE });
    assert.equal(l.lokasi.hash, '', 'fragmen dikosongkan');
    assert.equal(l.lokasi.search, '', 'kode tidak masuk query halaman');
    assert.equal(l.lokasi.pathname, `/verifikasi/${NOMOR}`);
    assert.equal(l.riwayat.panggilan.length, 1);
    assert.equal(l.riwayat.panggilan[0].url, `/verifikasi/${NOMOR}`);
    assert.deepEqual(l.riwayat.panggilan[0].state, { idx: 3, key: 'k' }, 'state riwayat router dipertahankan');
    const semua = semuaTeksDokumen();
    assert.equal(semua.toUpperCase().includes(KODE_POLOS), false);
    assert.equal(semua.toUpperCase().includes(KODE), false);
    assert.equal(log.join('\n').toUpperCase().includes(KODE_POLOS), false);
    assert.equal(log.join('\n').includes(NOMOR), false);
    assert.equal(document.title, 'Verifikasi Dokumen');
  });

  it('StrictMode (dua kali pasang): tetap satu GET', async () => {
    const l = pasang({ strict: true, jawab: () => jawabDokumen() });
    await tunggu();
    assert.equal(l.panggilan.length, 1);
    assert.equal(l.panggilan[0].signal.aborted, false, 'permintaan tidak dibatalkan oleh lepas-pasang sesaat');
    assert.match(l.teks(), /Dokumen asli/);
    assert.equal(l.lokasi.hash, '');
  });

  it('kode di fragmen tidak muncul lagi saat 404, 429, 503, dan galat jaringan', async () => {
    for (const jawab of [
      () => ({ status: 404, headers: {}, data: {} }),
      () => ({ status: 429, headers: { 'retry-after': '9' }, data: {} }),
      () => ({ status: 503, headers: {}, data: {} }),
      () => new Error(`gagal ${NOMOR} ${KODE}`),
    ]) {
      pasang({ jawab });
      await tunggu();
      assert.equal(semuaTeksDokumen().toUpperCase().includes(KODE_POLOS), false);
      assert.equal(log.join('\n').toUpperCase().includes(KODE_POLOS), false);
      assert.equal(log.join('\n').includes(NOMOR), false);
      lingkungan.bongkar();
      lingkungan = null;
      m.tenggatVerifikasi.bersihkan();
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });

  it('meta robots dan referrer terpasang selama aktif dan dilepas saat dilepas; judul tab dipulihkan', async () => {
    const l = pasang({ jawab: () => jawabDokumen() });
    await tunggu();
    const meta = () => jalan(document.head, (e) => e.tagName === 'META').map((e) => `${e.getAttribute('name')}=${e.getAttribute('content')}`);
    assert.deepEqual(meta().sort(), ['referrer=no-referrer', 'robots=noindex,nofollow']);
    assert.equal(document.title, 'Verifikasi Dokumen');
    l.bongkar();
    lingkungan = null;
    assert.deepEqual(meta(), []);
    assert.equal(document.title, 'Judul Lama');
  });

  it('dilepas saat permintaan berjalan: permintaan dibatalkan', async () => {
    const l = pasang({ jawab: (_p, _n, signal) => new Promise((_r, tolak) => { signal.addEventListener('abort', () => tolak(Object.assign(new Error('x'), { code: 'ERR_CANCELED' }))); }) });
    await tunggu();
    assert.equal(l.panggilan.length, 1);
    assert.equal(l.panggilan[0].signal.aborted, false);
    l.bongkar();
    lingkungan = null;
    await tunggu();
    assert.equal(l.panggilan[0].signal.aborted, true);
  });

  it('tanpa tautan keluar, tanpa kata Anda, tanpa em dash, ikon dekoratif aria-hidden', async () => {
    const l = pasang({ jawab: () => jawabDokumen() });
    await tunggu();
    assert.equal(jalan(dom.akar, (e) => (e.getAttribute('href') ?? '').startsWith('http')).length, 0);
    assert.doesNotMatch(l.teks(), /\banda\b/i);
    assert.equal(l.teks().includes('—'), false);
    const dekoratif = jalan(dom.akar, (e) => /^(Icon|CircularProgress)/.test(e.getAttribute('data-mui') ?? ''));
    assert.ok(dekoratif.length >= 1);
    dekoratif.forEach((e) => assert.equal(e.getAttribute('aria-hidden'), 'true'));
  });
});

describe('hasil', () => {
  it('VALID: lencana Dokumen asli, semua bidang, fokus pindah ke judul hasil', async () => {
    const l = pasang({ jawab: () => jawabDokumen() });
    await tunggu();
    const t = l.teks();
    for (const bagian of [
      'Dokumen asli', 'Jurnal KBM Matematika Kelas VII A', 'Jurnal Kegiatan Belajar Mengajar satu semester', 'SMP Negeri Uji',
      '3 Agustus 2026 sampai 18 Desember 2026', 'Budi Penerbit', 'Guru',
    ]) assert.ok(t.includes(bagian), `harus memuat: ${bagian}`);
    assert.match(t, /12 Desember 2026, \d{2}\.\d{2} \S+/, 'waktu terbit dengan label zona');
    assert.doesNotMatch(t, /dicabut/i);
    assert.equal(judulAktif().tagName, 'H2');
    assert.equal(judulAktif().textContent, 'Dokumen asli');
    assert.equal(judulAktif().getAttribute('tabindex'), '-1');
    assert.equal(tag('form').length, 0, 'tanpa formulir pada hasil');
    assert.equal(tag('a').length, 0);
  });

  it('VALID tanpa jabatan: hanya nama penerbit', async () => {
    const l = pasang({ jawab: () => jawabDokumen('VALID', { penerbit: { nama: 'Tanpa Jabatan', jabatan: null } }) });
    await tunggu();
    assert.match(l.teks(), /Tanpa Jabatan/);
    assert.doesNotMatch(l.teks(), /null/);
  });

  it('DICABUT: peringatan jelas, bukan status sah', async () => {
    const l = pasang({ jawab: () => jawabDokumen('DICABUT') });
    await tunggu();
    assert.match(l.teks(), /Dokumen telah dicabut/);
    assert.match(l.teks(), /tidak boleh dipakai/);
    assert.doesNotMatch(l.teks(), /Dokumen asli/);
    assert.equal(judulAktif().textContent, 'Dokumen telah dicabut');
  });

  it('bidang asing pada jawaban (nama murid) tidak ditampilkan', async () => {
    const respons = jawabDokumen();
    respons.data.data.nama_murid = 'Murid Rahasia';
    respons.data.data.sidik = 'f'.repeat(64);
    const l = pasang({ jawab: () => respons });
    await tunggu();
    assert.doesNotMatch(l.teks(), /Rahasia/);
    assert.doesNotMatch(l.teks(), /ffffffff/);
  });

  it('bentuk 200 rusak: pesan galat, bukan status sah', async () => {
    const l = pasang({ jawab: () => ({ status: 200, headers: {}, data: { data: { status: 'ASLI' } } }) });
    await tunggu();
    assert.doesNotMatch(l.teks(), /Dokumen asli/);
    assert.equal(tag('button')[0].textContent, 'Coba lagi');
    assert.equal(judulAktif().getAttribute('tabindex'), '-1');
  });
});

describe('formulir (tanpa kode di fragmen)', () => {
  it('tanpa kode: formulir satu kolom, nomor baca-saja, autocomplete mati, tanpa GET', async () => {
    const l = pasang({ hash: '', jawab: () => jawabDokumen() });
    await tunggu();
    assert.equal(l.panggilan.length, 0);
    assert.equal(tag('input').length, 1);
    // DOM mini tidak menurunkan huruf nama atribut seperti peramban.
    assert.equal(tag('input')[0].getAttribute('autoComplete') ?? tag('input')[0].getAttribute('autocomplete'), 'off');
    assert.equal(globalThis.__bidang.autoComplete, 'off');
    assert.match(l.teks(), /Kode cek/);
    assert.match(l.teks(), /halaman terakhir PDF/);
    assert.ok(l.teks().includes(NOMOR), 'nomor dari URL ditampilkan');
    assert.equal(tombol().textContent, 'Periksa');
    assert.equal(l.riwayat.panggilan.length, 0, 'tanpa fragmen tidak ada replaceState');
  });

  it('fragmen rusak (ganda atau bentuk salah): formulir, dan fragmen tetap dikosongkan', async () => {
    for (const hash of ['#kode=abc', `#kode=${KODE_POLOS}&kode=${KODE_POLOS}`, '#kode=']) {
      const l = pasang({ hash, jawab: () => jawabDokumen() });
      await tunggu();
      assert.equal(l.panggilan.length, 0);
      assert.equal(tag('input').length, 1);
      assert.equal(l.lokasi.hash, '');
      lingkungan.bongkar();
      lingkungan = null;
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });

  it('kode kosong atau bentuk salah ditolak di formulir tanpa GET; kode sah dikirim 4-4-4 dan tombol terkunci selama menunggu', async () => {
    let lepas;
    const l = pasang({ hash: '', jawab: () => new Promise((r) => { lepas = () => r(jawabDokumen()); }) });
    await tunggu();
    kirimForm();
    await tunggu();
    assert.equal(l.panggilan.length, 0);
    assert.match(l.teks(), /Masukkan kode cek/);
    ketik('abc');
    await tunggu();
    kirimForm();
    await tunggu();
    assert.equal(l.panggilan.length, 0);
    assert.match(l.teks(), /12 huruf dan angka/);
    ketik('abcd efgh jkmn');
    await tunggu();
    assert.equal(tag('input')[0].value ?? globalThis.__bidang.value, 'ABCD-EFGH-JKMN', 'ketikan diformat 4-4-4 huruf besar');
    kirimForm();
    await tunggu();
    assert.equal(l.panggilan.length, 1);
    assert.deepEqual(l.panggilan[0].params, { kode: KODE });
    assert.equal(tombol().hasAttribute('disabled'), true, 'tombol terkunci saat mengirim');
    kirimForm();
    await tunggu();
    assert.equal(l.panggilan.length, 1, 'kirim ulang saat menunggu tidak menggandakan GET');
    assert.equal(semuaTeksDokumen().toUpperCase().includes(KODE_POLOS), false, 'kode tidak tersisa di DOM');
    lepas();
    await tunggu();
    assert.match(l.teks(), /Dokumen asli/);
    assert.equal(judulAktif().textContent, 'Dokumen asli');
    assert.equal(l.panggilan.length, 1);
  });
});

describe('404 seragam', () => {
  const tolak404 = () => ({ status: 404, headers: {}, data: { kode: 'DOKUMEN_TIDAK_DITEMUKAN' } });

  it('dari fragmen dan dari formulir: satu pesan yang sama, role alert, fokus ke pesan, formulir tersedia untuk kode lain', async () => {
    const a = pasang({ jawab: tolak404 });
    await tunggu();
    const pesanA = a.teks();
    assert.match(pesanA, /Dokumen tidak ditemukan atau kode tidak cocok\./);
    assert.equal(jalan(dom.akar, (e) => e.getAttribute('role') === 'alert').length, 1);
    assert.equal(judulAktif().textContent, 'Dokumen tidak ditemukan atau kode tidak cocok.');
    assert.equal(tag('input').length, 1);
    ketik('zzzz zzzz zzzz');
    await tunggu();
    kirimForm();
    await tunggu();
    assert.equal(a.panggilan.length, 2);
    assert.equal(a.teks(), pesanA, 'teks identik untuk kode lain');
    assert.equal(judulAktif().textContent, 'Dokumen tidak ditemukan atau kode tidak cocok.');
  });
});

describe('429 dan 503', () => {
  it('429: pesan tunggu, hitung mundur, tombol terkunci sampai habis lalu dapat diulang; satu GET sampai itu', async () => {
    mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-12T00:00:00Z') });
    let n = 0;
    const l = pasang({ jawab: () => { n += 1; return n === 1 ? { status: 429, headers: { 'retry-after': '3' }, data: {} } : jawabDokumen(); } });
    await tunggu();
    assert.equal(l.panggilan.length, 1);
    assert.match(l.teks(), /Terlalu banyak pemeriksaan/);
    assert.match(l.teks(), /Coba lagi dalam 3 detik/);
    assert.equal(tombol().hasAttribute('disabled'), true);
    assert.equal(judulAktif().textContent, 'Terlalu banyak pemeriksaan');
    tombol().klik();
    await tunggu();
    assert.equal(l.panggilan.length, 1, 'tombol terkunci tidak mengirim');
    mock.timers.tick(1000);
    await tunggu();
    assert.match(l.teks(), /Coba lagi dalam 2 detik/);
    mock.timers.tick(2000);
    await tunggu();
    assert.equal(tombol().hasAttribute('disabled'), false);
    assert.equal(tombol().textContent, 'Coba lagi');
    tombol().klik();
    await tunggu();
    assert.equal(l.panggilan.length, 2);
    assert.deepEqual(l.panggilan[1].params, { kode: KODE }, 'ulang memakai kode di memori');
    assert.match(l.teks(), /Dokumen asli/);
  });

  it('tenggat per endpoint bertahan lintas pemasangan: halaman baru tidak mengirim GET selama tenggat', async () => {
    mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-12T00:00:00Z') });
    const a = pasang({ jawab: () => ({ status: 429, headers: { 'retry-after': '30' }, data: {} }) });
    await tunggu();
    assert.equal(a.panggilan.length, 1);
    lingkungan.bongkar();
    lingkungan = null;
    dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    const b = pasang({ nomor: 'ABN-2026-ZZZZ-ZZZZ-ZZZZ', jawab: () => jawabDokumen() });
    await tunggu();
    assert.equal(b.panggilan.length, 0, 'tidak ada GET selama tenggat');
    assert.match(b.teks(), /Coba lagi dalam \d+ detik/);
    assert.equal(tombol().hasAttribute('disabled'), true);
  });

  it('503: pesan coba lagi dan tombol Coba lagi yang mengirim GET baru', async () => {
    let n = 0;
    const l = pasang({ jawab: () => { n += 1; return n === 1 ? { status: 503, headers: {}, data: { kode: 'LAYANAN_SIBUK' } } : jawabDokumen(); } });
    await tunggu();
    assert.match(l.teks(), /Layanan sedang sibuk\. Coba lagi beberapa saat lagi\./);
    assert.equal(jalan(dom.akar, (e) => e.getAttribute('role') === 'alert').length, 1);
    assert.equal(tombol().hasAttribute('disabled'), false);
    tombol().klik();
    await tunggu();
    assert.equal(l.panggilan.length, 2);
    assert.match(l.teks(), /Dokumen asli/);
  });

  it('galat jaringan: pesan umum tanpa nomor, kode, atau URL', async () => {
    const l = pasang({ jawab: () => new Error(`gagal http://api.tiruan.test/api/v1/public/verifikasi-dokumen/${NOMOR}?kode=${KODE}`) });
    await tunggu();
    assert.match(l.teks(), /Pemeriksaan belum berhasil/);
    assert.equal(/kode=|api\.tiruan/.test(l.teks()), false);
  });
});

describe('rute', () => {
  it('/verifikasi tanpa nomor tidak memasang halaman dan jatuh ke wildcard', async () => {
    pasangUrl('/verifikasi', '');
    const l = pasang({ awalAda: false, hash: '', jawab: () => jawabDokumen() });
    await tunggu();
    assert.match(l.teks(), /HALAMAN-404/);
    assert.equal(l.panggilan.length, 0);
  });
});
