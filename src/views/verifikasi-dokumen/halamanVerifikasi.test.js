// Halaman verifikasi dokumen publik: React DOM klien SUNGGUHAN di atas DOM mini (utils/ujiDom.js), `createBrowserRouter`
// `BrowserRouter` + `useRoutes` PRODUKSI (seperti index.jsx dan App.jsx) yang membaca LOKASI dan RIWAYAT peramban tiruan yang SAMA dengan penangkap kode (apps/verifikasi-dokumen/perambanUji.js),
// hook dan klien API sungguhan. Yang ditiru hanya MUI (komponen fungsi seperti tautan router tetap dirender sungguhan), ikon, dan
// lapisan jaringan (`klien.get`). Sinkronisasi memakai kondisi yang diamati, bukan jeda tetap.
import { setImmediate } from 'node:timers';
import { after, afterEach, before, beforeEach, describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { pasangDomUji } from '../../utils/ujiDom.js';
import { AKAR_SRC, bundelUji } from '../../apps/verifikasi-dokumen/bundelUji.js';
import { pasangPeramban, sampai, stabil } from '../../apps/verifikasi-dokumen/perambanUji.js';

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
          React.createElement('input', {
            id: props.id, value: props.value, onChange: props.onChange, tabIndex: 0, autoComplete: h.autoComplete, maxLength: h.maxLength,
            'aria-invalid': h['aria-invalid'], 'aria-describedby': h['aria-describedby'], ref: props.inputRef,
          }));
      }
      if (nama === 'CircularProgress') return React.createElement('span', { ...atribut, 'data-mui': nama });
      // Komponen fungsi (mis. tautan React Router) dirender sungguhan supaya elemen produksinya tidak tersembunyi.
      if (props.component && typeof props.component !== 'string') return React.createElement(props.component, { to: props.to, ref }, props.children);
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

// Jaringan di luar `klien` tiruan: XMLHttpRequest dan fetch dipasangi perekam SEBELUM bundel dimuat (axios memilih adaptornya
// saat dimuat), jadi permintaan lewat klien HTTP bawaan pun tercatat.
const jaringanLangsung = [];
class XhrPerekam {
  open(metode, url) { jaringanLangsung.push(`${metode} ${url}`); }
  setRequestHeader() {}
  getAllResponseHeaders() { return ''; }
  abort() {}
  send() { setImmediate(() => this.onerror?.()); }
}
const asliXhr = globalThis.XMLHttpRequest;
const asliFetch = globalThis.fetch;
const asliFormData = globalThis.FormData;

let m;
before(async () => {
  globalThis.XMLHttpRequest = XhrPerekam;
  // React membaca `FormData(form)` bila sebuah transisi (navigate) dimulai saat submit; FormData Node menolak form DOM mini.
  globalThis.FormData = class {};
  globalThis.fetch = async (url) => { jaringanLangsung.push(`fetch ${url?.url ?? url}`); throw new TypeError('jaringan diputus uji'); };
  m = await bundelUji(`
    import React, { useEffect, useState } from 'react';
    import { createRoot } from 'react-dom/client';
    import { BrowserRouter, useLocation, useNavigate, useRoutes } from 'react-router-dom';
    import VerifikasiDokumen from 'src/views/verifikasi-dokumen/VerifikasiDokumen.jsx';
    import CariDokumen from 'src/views/verifikasi-dokumen/CariDokumen.jsx';
    import { periksaDokumen } from 'src/apps/verifikasi-dokumen/apiVerifikasiDokumen.js';
    import { tenggatVerifikasi } from 'src/apps/verifikasi-dokumen/tenggatVerifikasi.js';
    import { pasangPenangkapKode, penangkapKode } from 'src/apps/verifikasi-dokumen/penangkapKode.js';
    const klien = { get: (...a) => globalThis.__klien.get(...a) };
    // Merekam apa yang dilihat router: tidak boleh pernah memuat kode.
    const Pengintai = () => {
      const { pathname, search, hash } = useLocation();
      globalThis.__navigate = useNavigate();
      (globalThis.__lokasiRouter ||= []).push({ pathname, search, hash });
      return null;
    };
    // Menahan pemasangan halaman (meniru chunk lazy yang tertunda) sampai __lepasTahan() dipanggil.
    const Ditahan = () => {
      const [siap, setSiap] = useState(!globalThis.__tahan);
      useEffect(() => { globalThis.__lepasTahan = () => setSiap(true); }, []);
      return siap ? React.createElement(VerifikasiDokumen, { klien }) : null;
    };
    const Hilang = () => React.createElement('div', null, 'HALAMAN-404');
    const Rute = () => useRoutes([
      { path: '/verifikasi', element: React.createElement(CariDokumen) },
      { path: '/verifikasi/:nomor', element: React.createElement(Ditahan) },
      { path: '*', element: React.createElement(Hilang) },
    ]);
    const Aplikasi = () => React.createElement(BrowserRouter, null, React.createElement(Pengintai), React.createElement(Rute));
    export { React, createRoot, Aplikasi, tenggatVerifikasi, pasangPenangkapKode, penangkapKode, periksaDokumen };
  `, { plugins: [plugin] });
});

const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';
const NOMOR_LAIN = 'ABN-2026-2345-6789-ABCD';
const JALUR = `/verifikasi/${NOMOR}`;
// Sengaja berbeda dari contoh format pada teks bantuan halaman (ABCD-EFGH-JKMN), supaya pemeriksaan kebocoran bermakna.
const KODE = 'CDEF-GHJK-MNPQ';
const KODE_POLOS = 'CDEFGHJKMNPQ';
const KODE_TOLAK = 'ZZZZ-ZZZZ-ZZZZ';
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
const tolak404 = () => ({ status: 404, headers: {}, data: { kode: 'DOKUMEN_TIDAK_DITEMUKAN' } });
const PESAN_404 = 'Dokumen tidak ditemukan atau kode tidak cocok.';

let dom;
let peramban;
let lingkungan;
let lepasPenangkap;
let log;

beforeEach(() => {
  dom = pasangDomUji();
  document.title = 'Judul Lama';
  m.tenggatVerifikasi.bersihkan();
  globalThis.__lokasiRouter = [];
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
  peramban?.lepas();
  peramban = null;
  dom?.lepas();
});
after(() => {
  m.tenggatVerifikasi.bersihkan();
  globalThis.XMLHttpRequest = asliXhr;
  globalThis.fetch = asliFetch;
  globalThis.FormData = asliFormData;
});

function jalan(node, cocok) {
  const hasil = [];
  const telusuri = (n) => n.childNodes.forEach((c) => { if (c.nodeType === 1) { if (cocok(c)) hasil.push(c); telusuri(c); } });
  telusuri(node);
  return hasil;
}
const tag = (nama) => jalan(dom.akar, (e) => e.tagName === nama.toUpperCase());
const teks = () => dom.akar.textContent;

/** `jawab(params, nomorPanggilan, signal)` memprogram jaringan; mengembalikan respons atau melempar. */
function pasang({
  url = `${JALUR}#kode=${KODE_POLOS.toLowerCase()}`, jawab, strict = false, stateAwal, tahan = false,
} = {}) {
  globalThis.__tahan = tahan;
  peramban = pasangPeramban(url);
  if (stateAwal) peramban.riwayat.replaceState(stateAwal, '');
  // Urutan produksi: penangkap dipasang saat Router.jsx dimuat, SEBELUM BrowserRouter membaca lokasi.
  lepasPenangkap = m.pasangPenangkapKode();
  const panggilan = [];
  globalThis.__klien = {
    get: async (jalur, opsi) => {
      panggilan.push({ jalur, params: opsi?.params, signal: opsi?.signal });
      const isi = await jawab(opsi?.params, panggilan.length, opsi?.signal);
      if (isi instanceof Error) throw isi;
      return isi;
    },
  };
  const akar = m.createRoot(dom.akar);
  const isi = m.React.createElement(m.Aplikasi);
  akar.render(strict ? m.React.createElement(m.React.StrictMode, null, isi) : isi);
  lingkungan = {
    panggilan,
    navigate: (...a) => globalThis.__navigate(...a),
    bongkar: () => { akar.unmount(); lepasPenangkap(); },
  };
  return lingkungan;
}

const judulAktif = () => document.activeElement;
const tombol = () => tag('button')[0];
const kirimForm = () => tag('form')[0].kirim({ type: 'submit', bubbles: true });
const ketik = async (nilai) => {
  globalThis.__bidang.onChange({ target: { value: nilai } });
  await sampai(() => globalThis.__bidang.value !== undefined && globalThis.__bidang.value === nilai.toUpperCase().replace(/[\s-]/g, '').replace(/(.{4})(?=.)/g, '$1-').slice(0, 14), 'ketikan diterapkan');
};
const semuaTeksDokumen = () => `${teks()}\n${document.title}\n${jalan(document.documentElement, () => true).map((e) => [...e.atribut.values()].join(' ')).join('\n')}`;
const adaKode = (nilai) => nilai.toUpperCase().includes(KODE_POLOS) || nilai.toUpperCase().includes(KODE);
/** Jawaban menurut kode yang dikirim: KODE sah, KODE_TOLAK ditolak. */
const menurutKode = (params) => (params.kode === KODE ? jawabDokumen() : tolak404());
const tunggu404 = () => sampai(() => teks().includes(PESAN_404) && document.activeElement.tagName === 'H2', 'pesan 404 dan fokus');
const tungguAsli = () => sampai(() => teks().includes('Dokumen asli') && document.activeElement.tagName === 'H2', 'hasil asli dan fokus');

describe('fragmen, satu GET, dan privasi kode', () => {
  it('kode di fragmen: satu GET 4-4-4; URL bersih sebelum router; state riwayat dipertahankan; router tidak pernah melihat kode', async () => {
    const stateAwal = { idx: 2, key: 'kunci-awal', usr: null };
    const l = pasang({ stateAwal, jawab: () => jawabDokumen() });
    assert.equal(peramban.url(), JALUR, 'URL sudah bersih sebelum render pertama');
    await tungguAsli();
    assert.equal(l.panggilan.length, 1);
    assert.equal(l.panggilan[0].jalur, `/api/v1/public/verifikasi-dokumen/${NOMOR}`);
    assert.deepEqual(l.panggilan[0].params, { kode: KODE });
    assert.equal(peramban.lokasi.hash, '');
    assert.equal(peramban.lokasi.search, '');
    assert.equal(peramban.riwayat.state.idx, 2);
    assert.equal(peramban.riwayat.state.key, 'kunci-awal');
    assert.ok(peramban.semuaUrl().every((u) => !/kode/i.test(u)));
    assert.ok(globalThis.__lokasiRouter.length > 0);
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === '' && x.search === ''), 'useLocation tidak pernah memuat kode');
    const semua = semuaTeksDokumen();
    assert.equal(adaKode(semua), false);
    assert.equal(adaKode(log.join('\n')), false);
    assert.equal(log.join('\n').includes(NOMOR), false);
    assert.equal(document.title, 'Verifikasi Dokumen');
    assert.equal(m.penangkapKode.ambil(NOMOR), undefined, 'tidak ada titipan tersisa setelah hasil final');
  });

  it('StrictMode (dua kali pasang): tetap satu GET dan permintaan tidak dibatalkan', async () => {
    const l = pasang({ strict: true, jawab: () => jawabDokumen() });
    await tungguAsli();
    await stabil();
    assert.equal(l.panggilan.length, 1);
    assert.equal(l.panggilan[0].signal.aborted, false);
    assert.equal(peramban.lokasi.hash, '');
  });

  it('kode tidak muncul di DOM, judul, atau konsol pada 404, 429, 503, dan galat jaringan', async () => {
    for (const jawab of [
      tolak404,
      () => ({ status: 429, headers: { 'retry-after': '9' }, data: {} }),
      () => ({ status: 503, headers: {}, data: {} }),
      () => new Error(`gagal ${NOMOR} ${KODE}`),
    ]) {
      const l = pasang({ jawab });
      await sampai(() => tag('button').length + tag('h2').length > 0, 'hasil');
      await stabil();
      assert.equal(l.panggilan.length, 1);
      assert.equal(adaKode(semuaTeksDokumen()), false);
      assert.equal(adaKode(log.join('\n')), false);
      assert.equal(log.join('\n').includes(NOMOR), false);
      lingkungan.bongkar();
      lingkungan = null;
      peramban.lepas();
      m.tenggatVerifikasi.bersihkan();
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });

  it('meta robots dan referrer terpasang selama aktif dan dilepas saat dilepas; judul tab dipulihkan', async () => {
    const l = pasang({ jawab: () => jawabDokumen() });
    await tungguAsli();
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
    await sampai(() => l.panggilan.length === 1, 'GET pertama');
    assert.equal(l.panggilan[0].signal.aborted, false);
    l.bongkar();
    lingkungan = null;
    await sampai(() => l.panggilan[0].signal.aborted, 'pembatalan');
  });

  it('tanpa tautan keluar, tautan beranda produksi ber-href "/", tanpa kata Anda, tanpa em dash, ikon dekoratif aria-hidden', async () => {
    const l = pasang({ jawab: () => jawabDokumen() });
    await tungguAsli();
    const tautan = tag('a');
    assert.equal(tautan.length, 1, 'tautan beranda produksi dirender sungguhan (bukan tiruan)');
    assert.equal(tautan[0].getAttribute('href'), '/');
    assert.equal(tautan[0].textContent, 'Kembali ke beranda');
    for (const a of tautan) {
      const href = a.getAttribute('href') ?? '';
      if (/^[a-z]+:/i.test(href) || href.startsWith('//')) assert.match(a.getAttribute('rel') ?? '', /noreferrer.*noopener|noopener.*noreferrer/);
    }
    assert.equal(jalan(dom.akar, (e) => /^https?:/.test(e.getAttribute('href') ?? '')).length, 0);
    assert.doesNotMatch(teks(), /\banda\b/i);
    assert.equal(teks().includes('—'), false);
    assert.equal(l.panggilan.length, 1);
    const dekoratif = jalan(dom.akar, (e) => /^(Icon|CircularProgress)/.test(e.getAttribute('data-mui') ?? ''));
    assert.ok(dekoratif.length >= 1);
    dekoratif.forEach((e) => assert.equal(e.getAttribute('aria-hidden'), 'true'));
  });
});

describe('nomor yang SAMA dengan fragmen kode baru (router dan lokasi yang sama)', () => {
  it('kode sah lalu kode ditolak: fragmen dibersihkan segera, GET kedua dengan kode baru, hasil pertama tidak bertahan', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    assert.equal(l.panggilan.length, 1);
    peramban.navigasiFragmen(`${JALUR}#kode=${KODE_TOLAK.replaceAll('-', '').toLowerCase()}`);
    assert.equal(peramban.url(), JALUR, 'fragmen dikosongkan segera (sinkron dengan navigasi)');
    assert.equal(JSON.stringify(peramban.riwayat.state ?? null).toUpperCase().includes('ZZZZ'), false, 'state tidak memuat kode dan tidak diberi penanda');
    assert.equal(JSON.stringify(peramban.riwayat.state ?? null).includes('vdw'), false);
    await tunggu404();
    assert.equal(l.panggilan.length, 2);
    assert.deepEqual(l.panggilan[1].params, { kode: KODE_TOLAK });
    assert.doesNotMatch(teks(), /Dokumen asli/);
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === ''), 'router tidak pernah menyimpan kode kedua');
    assert.equal(adaKode(semuaTeksDokumen()) || semuaTeksDokumen().includes('ZZZZ'), false);
    assert.ok(peramban.semuaUrl().every((u) => !/kode/i.test(u)));
    await stabil();
    assert.equal(l.panggilan.length, 2, 'tepat satu GET per tautan');
  });

  it('kode ditolak lalu kode sah: hasil asli menggantikan penolakan', async () => {
    const l = pasang({ url: `${JALUR}#kode=zzzzzzzzzzzz`, jawab: menurutKode });
    await tunggu404();
    peramban.navigasiFragmen(`${JALUR}#kode=${KODE_POLOS}`);
    assert.equal(peramban.url(), JALUR);
    await tungguAsli();
    assert.doesNotMatch(teks(), /tidak ditemukan/i);
    assert.equal(l.panggilan.length, 2);
    assert.equal(judulAktif().textContent, 'Dokumen asli');
  });

  it('respons usang diabaikan: pemeriksaan pertama masih berjalan saat kode baru datang, jawabannya yang lambat tidak menimpa', async () => {
    let lepasPertama;
    const l = pasang({
      jawab: (params, n) => (n === 1
        ? new Promise((r) => { lepasPertama = () => r(jawabDokumen()); })
        : menurutKode(params)),
      url: `${JALUR}#kode=${KODE_POLOS}`,
    });
    await sampai(() => l.panggilan.length === 1, 'GET pertama');
    peramban.navigasiFragmen(`${JALUR}#kode=zzzzzzzzzzzz`);
    await tunggu404();
    assert.equal(l.panggilan[0].signal.aborted, true, 'pemeriksaan sebelumnya dibatalkan');
    lepasPertama();
    await stabil();
    assert.match(teks(), /Dokumen tidak ditemukan atau kode tidak cocok\./);
    assert.doesNotMatch(teks(), /Dokumen asli/, 'respons usang tidak menampilkan hasil lama');
  });

  it('mundur dan maju: tanpa GET tambahan, tanpa kode di URL; entri pulihan yang membawa kode memicu pemeriksaan baru dan dibersihkan', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    peramban.navigasiFragmen(`${JALUR}#kode=zzzzzzzzzzzz`);
    await tunggu404();
    assert.equal(l.panggilan.length, 2);
    peramban.mundur();
    await stabil();
    assert.equal(peramban.url(), JALUR);
    assert.equal(l.panggilan.length, 2, 'mundur ke entri bersih tidak memeriksa ulang');
    peramban.maju();
    await stabil();
    assert.equal(peramban.url(), JALUR);
    assert.equal(l.panggilan.length, 2, 'maju juga tidak');
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === ''));
    // Entri riwayat yang masih memuat kode (mis. pemulihan sesi): mundur ke sana adalah tautan baru.
    peramban.isiEntri(`${JALUR}#kode=${KODE_POLOS}`);
    peramban.mundur();
    await sampai(() => l.panggilan.length === 3, 'GET untuk entri pulihan');
    assert.deepEqual(l.panggilan[2].params, { kode: KODE });
    assert.equal(peramban.url(), JALUR, 'entri pulihan dibersihkan di tempat');
    await tungguAsli();
    assert.ok(peramban.semuaUrl().every((u) => !/kode/i.test(u)));
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === ''));
  });

  it('fragmen berparameter kode yang RUSAK (pendek, ganda, kosong, SANGAT panjang) pada nomor yang sama: pemeriksaan lama dibatalkan, hasil lama dikosongkan, penolakan seragam', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    let n = 1;
    for (const hash of ['#kode=abc', `#kode=${KODE_POLOS}&kode=${KODE_POLOS}`, '#kode=', `#kode=${'a'.repeat(5000)}`]) {
      peramban.navigasiFragmen(`${JALUR}${hash}`);
      assert.equal(peramban.url(), JALUR, `fragmen dibersihkan: ${hash.slice(0, 15)}`);
      await sampai(() => teks().includes(PESAN_404) && tag('input').length === 1, 'penolakan seragam');
      assert.doesNotMatch(teks(), /Dokumen asli/, 'bukan hasil lama');
      assert.equal(l.panggilan.length, n, 'tanpa GET baru untuk kode rusak');
      // Pulihkan hasil sah untuk putaran berikutnya.
      peramban.navigasiFragmen(`${JALUR}#kode=${KODE_POLOS}`);
      n += 1;
      const sasaran = n;
      await sampai(() => l.panggilan.length === sasaran && teks().includes('Dokumen asli'), 'hasil sah kembali');
    }
  });

  it('kode rusak saat pemeriksaan lama MASIH berjalan: pemeriksaan dibatalkan dan jawabannya yang lambat tidak menimpa penolakan', async () => {
    let lepasPertama;
    const l = pasang({ jawab: () => new Promise((r) => { lepasPertama = () => r(jawabDokumen()); }) });
    await sampai(() => l.panggilan.length === 1, 'GET pertama');
    peramban.navigasiFragmen(`${JALUR}#kode=${'x'.repeat(400)}`);
    await tunggu404();
    assert.equal(l.panggilan[0].signal.aborted, true);
    lepasPertama();
    await stabil();
    assert.doesNotMatch(teks(), /Dokumen asli/);
    assert.match(teks(), /Dokumen tidak ditemukan atau kode tidak cocok\./);
  });

  it('jangkar biasa (#atas) tidak dihapus dan tidak memicu apa pun: hasil dan GET tetap', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    peramban.navigasiFragmen(`${JALUR}#atas`);
    await stabil();
    assert.equal(peramban.url(), `${JALUR}#atas`);
    assert.match(teks(), /Dokumen asli/);
    assert.equal(l.panggilan.length, 1);
  });

  it('tautan baru untuk NOMOR LAIN: pemeriksaan lama dibatalkan, satu GET untuk nomor baru', async () => {
    const l = pasang({ jawab: (params, n, signal) => (n === 1 ? new Promise((_r, tolak) => { signal.addEventListener('abort', () => tolak(Object.assign(new Error('x'), { code: 'ERR_CANCELED' }))); }) : menurutKode(params)) });
    await sampai(() => l.panggilan.length === 1, 'GET pertama');
    peramban.navigasiFragmen(`/verifikasi/${NOMOR_LAIN}#kode=${KODE_POLOS}`);
    await tungguAsli();
    assert.equal(l.panggilan.length, 2);
    assert.equal(l.panggilan[1].jalur, `/api/v1/public/verifikasi-dokumen/${NOMOR_LAIN}`);
    await sampai(() => l.panggilan[0].signal.aborted, 'pembatalan pemeriksaan lama');
    assert.equal(peramban.url(), `/verifikasi/${NOMOR_LAIN}`);
    assert.ok(teks().includes(NOMOR_LAIN));
  });
});

describe('nomor di luar kontrak', () => {
  it('nomor tak sah: penolakan seragam tanpa GET, tanpa formulir, tanpa menampilkan nomor, fragmen tetap dibersihkan', async () => {
    for (const nomor of ['ABN-2026-HMPQ-RSTV-WXYI', 'ABN-2026-HMPQ-RSTV-WXY0', 'abn-2026-hmpq-rstv-wxyz', 'ABN-bad', 'x'.repeat(120)]) {
      const l = pasang({ url: `/verifikasi/${nomor}#kode=${KODE_POLOS}`, jawab: () => jawabDokumen() });
      await tunggu404();
      await stabil();
      assert.equal(l.panggilan.length, 0, nomor);
      assert.equal(judulAktif().textContent, PESAN_404, 'fokus pada pesan penolakan');
      assert.equal(tag('input').length, 0);
      assert.equal(teks().includes(nomor), false);
      assert.equal(peramban.url(), `/verifikasi/${nomor}`);
      assert.equal(adaKode(semuaTeksDokumen()), false);
      assert.equal(jalan(dom.akar, (e) => e.getAttribute('role') === 'alert').length, 1);
      lingkungan.bongkar();
      lingkungan = null;
      peramban.lepas();
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });
});

describe('hasil', () => {
  // Waktu terbit tampil menurut zona PEMBACA (kontrak 48.6), jadi harapan persisnya dinyatakan per zona. Cap waktu contoh:
  // 2026-12-12T07:32:00Z. Formatter dibuat tiap pemanggilan, sehingga TZ proses cukup diganti selama uji.
  for (const [zona, harap] of [
    ['Asia/Jakarta', '12 Desember 2026, 14.32 WIB'],
    ['America/New_York', '12 Desember 2026, 02.32 EST'],
    ['Pacific/Honolulu', '11 Desember 2026, 21.32 HAST'],
  ]) {
    it(`waktu terbit menurut zona pembaca: ${zona}`, async () => {
      const zonaSebelum = process.env.TZ;
      process.env.TZ = zona;
      try {
        pasang({ jawab: () => jawabDokumen() });
        await tungguAsli();
        assert.ok(teks().includes(`Diterbitkan pada${harap}`), `harus memuat: ${harap}`);
      } finally {
        if (zonaSebelum === undefined) delete process.env.TZ;
        else process.env.TZ = zonaSebelum;
      }
    });
  }

  it('VALID: lencana Dokumen asli, semua bidang, fokus pindah ke judul hasil', async () => {
    pasang({ jawab: () => jawabDokumen() });
    await tungguAsli();
    const t = teks();
    for (const bagian of [
      'Dokumen asli', 'Jurnal KBM Matematika Kelas VII A', 'Jurnal Kegiatan Belajar Mengajar satu semester', 'SMP Negeri Uji',
      '3 Agustus 2026 sampai 18 Desember 2026', 'Budi Penerbit', 'Guru',
    ]) assert.ok(t.includes(bagian), `harus memuat: ${bagian}`);
    // Tanggal dan jamnya bergantung zona pembaca; nilai persisnya dijaga per zona pada uji 'waktu terbit menurut zona pembaca'.
    assert.match(t, /\d{1,2} Desember 2026, \d{2}\.\d{2} \S+/, 'waktu terbit dengan label zona');
    assert.doesNotMatch(t, /dicabut/i);
    assert.equal(judulAktif().tagName, 'H2');
    assert.equal(judulAktif().textContent, 'Dokumen asli');
    assert.equal(judulAktif().getAttribute('tabindex'), '-1');
    assert.equal(tag('form').length, 0, 'tanpa formulir pada hasil');
  });

  it('VALID tanpa jabatan: hanya nama penerbit', async () => {
    pasang({ jawab: () => jawabDokumen('VALID', { penerbit: { nama: 'Tanpa Jabatan', jabatan: null } }) });
    await tungguAsli();
    assert.match(teks(), /Tanpa Jabatan/);
    assert.doesNotMatch(teks(), /null/);
  });

  it('DICABUT: peringatan jelas, bukan status sah', async () => {
    pasang({ jawab: () => jawabDokumen('DICABUT') });
    await sampai(() => teks().includes('Dokumen telah dicabut') && document.activeElement.tagName === 'H2', 'dicabut dan fokus');
    assert.match(teks(), /tidak boleh dipakai/);
    assert.doesNotMatch(teks(), /Dokumen asli/);
    assert.equal(judulAktif().textContent, 'Dokumen telah dicabut');
  });

  it('bidang asing pada jawaban (nama murid) tidak ditampilkan', async () => {
    const respons = jawabDokumen();
    respons.data.data.nama_murid = 'Murid Rahasia';
    respons.data.data.sidik = 'f'.repeat(64);
    pasang({ jawab: () => respons });
    await tungguAsli();
    assert.doesNotMatch(teks(), /Rahasia/);
    assert.doesNotMatch(teks(), /ffffffff/);
  });

  it('respons 200 yang melanggar kontrak (tanggal mustahil, periode terbalik, waktu tanpa zona, jabatan angka): pesan galat, bukan lencana sah', async () => {
    for (const ubah of [
      { periode: { mulai: '2026-02-30', selesai: '2026-12-18' } },
      { periode: { mulai: '2026-12-18', selesai: '2026-08-03' } },
      { diterbitkan_pada: '2026-12-12T07:32:00' },
      { penerbit: { nama: 'X', jabatan: 7 } },
    ]) {
      pasang({ jawab: () => jawabDokumen('VALID', ubah) });
      await sampai(() => teks().includes('Jawaban layanan tidak dikenali') && document.activeElement.tagName === 'H2', 'galat bentuk dan fokus');
      assert.doesNotMatch(teks(), /Dokumen asli/);
      assert.equal(tombol().textContent, 'Coba lagi');
      assert.equal(judulAktif().getAttribute('tabindex'), '-1');
      lingkungan.bongkar();
      lingkungan = null;
      peramban.lepas();
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });
});

describe('formulir (tanpa kode di fragmen)', () => {
  it('tanpa kode: formulir satu kolom, nomor baca-saja, autocomplete mati, tanpa GET', async () => {
    const l = pasang({ url: JALUR, jawab: () => jawabDokumen() });
    await sampai(() => tag('input').length === 1, 'formulir');
    await stabil();
    assert.equal(l.panggilan.length, 0);
    // DOM mini tidak menurunkan huruf nama atribut seperti peramban.
    assert.equal(tag('input')[0].getAttribute('autoComplete') ?? tag('input')[0].getAttribute('autocomplete'), 'off');
    assert.equal(globalThis.__bidang.autoComplete, 'off');
    assert.match(teks(), /Kode cek/);
    assert.match(teks(), /halaman terakhir PDF/);
    assert.ok(teks().includes(NOMOR), 'nomor dari URL ditampilkan');
    assert.equal(tombol().textContent, 'Periksa');
    assert.equal(peramban.panggilanGanti.filter((p) => p.url !== null && p.url !== JALUR).length, 0);
  });

  it('fragmen berparameter kode rusak saat muat pertama: penolakan seragam (dengan formulir), tanpa GET, URL bersih', async () => {
    for (const hash of ['#kode=abc', `#kode=${KODE_POLOS}&kode=${KODE_POLOS}`, '#kode=', `#kode=${'a'.repeat(5000)}`]) {
      const l = pasang({ url: `${JALUR}${hash}`, jawab: () => jawabDokumen() });
      await tunggu404();
      await stabil();
      assert.equal(l.panggilan.length, 0);
      assert.equal(tag('input').length, 1);
      assert.equal(peramban.url(), JALUR);
      lingkungan.bongkar();
      lingkungan = null;
      peramban.lepas();
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });

  it('validasi lokal dihubungkan ke kolom: aria-invalid, aria-describedby, role alert, dan fokus kembali ke kolom', async () => {
    const l = pasang({ url: JALUR, jawab: () => jawabDokumen() });
    await sampai(() => tag('input').length === 1, 'formulir');
    const input = tag('input')[0];
    assert.equal(input.getAttribute('aria-invalid'), 'false');
    assert.equal(input.getAttribute('aria-describedby'), 'kode-cek-bantuan');
    kirimForm();
    await sampai(() => /Masukkan kode cek yang tercetak/.test(teks()), 'pesan kode kosong');
    const bantuan = jalan(dom.akar, (e) => e.id === 'kode-cek-bantuan')[0];
    assert.equal(input.getAttribute('aria-invalid'), 'true');
    assert.equal(input.getAttribute('aria-describedby'), bantuan.id);
    assert.equal(bantuan.getAttribute('role'), 'alert', 'perubahan diumumkan');
    assert.match(bantuan.textContent, /Masukkan kode cek yang tercetak/);
    assert.equal(judulAktif(), input, 'fokus kembali ke kolom');
    await ketik('abc');
    kirimForm();
    await sampai(() => /12 huruf dan angka/.test(teks()), 'pesan bentuk');
    assert.equal(l.panggilan.length, 0);
    assert.equal(judulAktif(), input);
    await ketik('cdef ghjk mnpq');
    kirimForm();
    await tungguAsli();
    assert.equal(l.panggilan.length, 1);
  });

  it('kode sah dikirim 4-4-4 dan tombol terkunci selama menunggu; kirim ulang tidak menggandakan GET; kode tidak tersisa di DOM', async () => {
    let lepas;
    const l = pasang({ url: JALUR, jawab: () => new Promise((r) => { lepas = () => r(jawabDokumen()); }) });
    await sampai(() => tag('input').length === 1, 'formulir');
    await ketik('cdef ghjk mnpq');
    kirimForm();
    await sampai(() => l.panggilan.length === 1, 'GET');
    assert.deepEqual(l.panggilan[0].params, { kode: KODE });
    await sampai(() => tombol()?.hasAttribute('disabled'), 'tombol terkunci');
    kirimForm();
    await stabil();
    assert.equal(l.panggilan.length, 1, 'kirim ulang saat menunggu tidak menggandakan GET');
    assert.equal(adaKode(semuaTeksDokumen()), false, 'kode tidak tersisa di DOM');
    lepas();
    await tungguAsli();
    assert.equal(judulAktif().textContent, 'Dokumen asli');
    assert.equal(l.panggilan.length, 1);
  });
});

describe('404 seragam', () => {
  it('dari fragmen dan dari formulir: satu pesan yang sama, role alert, fokus ke pesan, formulir tersedia untuk kode lain', async () => {
    const a = pasang({ jawab: tolak404 });
    await tunggu404();
    const pesanA = teks();
    assert.equal(jalan(dom.akar, (e) => e.getAttribute('role') === 'alert').length, 1);
    assert.equal(judulAktif().textContent, PESAN_404);
    assert.equal(tag('input').length, 1);
    await ketik('zzzz zzzz zzzz');
    kirimForm();
    await sampai(() => a.panggilan.length === 2, 'GET kedua');
    await stabil();
    await tunggu404();
    assert.equal(teks(), pesanA, 'teks identik untuk kode lain');
    assert.equal(judulAktif().textContent, PESAN_404);
  });
});

describe('429 dan 503', () => {
  const jawab429 = (detik) => () => ({ status: 429, headers: { 'retry-after': String(detik) }, data: {} });
  const sisaTeks = () => /Coba lagi dalam (\d+) detik/.exec(teks())?.[1];

  it('429: pesan tunggu, hitung mundur, tombol terkunci sampai habis lalu dapat diulang; satu GET sampai itu', async () => {
    mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-12T00:00:00Z') });
    let n = 0;
    const l = pasang({ jawab: () => { n += 1; return n === 1 ? jawab429(3)() : jawabDokumen(); } });
    await sampai(() => sisaTeks() === '3' && document.activeElement.tagName === 'H2', 'hitung mundur 3 dan fokus');
    assert.equal(l.panggilan.length, 1);
    assert.match(teks(), /Terlalu banyak pemeriksaan/);
    assert.equal(tombol().hasAttribute('disabled'), true);
    assert.equal(judulAktif().textContent, 'Terlalu banyak pemeriksaan');
    tombol().klik();
    await stabil();
    assert.equal(l.panggilan.length, 1, 'tombol terkunci tidak mengirim');
    mock.timers.tick(1000);
    await sampai(() => sisaTeks() === '2', 'hitung mundur 2');
    mock.timers.tick(2000);
    await sampai(() => !tombol().hasAttribute('disabled'), 'tombol terbuka');
    assert.equal(tombol().textContent, 'Coba lagi');
    tombol().klik();
    await tungguAsli();
    assert.equal(l.panggilan.length, 2);
    assert.deepEqual(l.panggilan[1].params, { kode: KODE }, 'ulang memakai kode di memori');
  });

  it('tenggat per endpoint mengunci FORMULIR dan tombol sejak pemasangan di halaman lain; kirim saat terkunci tidak mengirim GET', async () => {
    mock.timers.enable({ apis: ['setInterval', 'Date'], now: Date.parse('2026-12-12T00:00:00Z') });
    const a = pasang({ jawab: jawab429(30) });
    await sampai(() => sisaTeks() === '30', 'tenggat dicatat');
    assert.equal(a.panggilan.length, 1);
    lingkungan.bongkar();
    lingkungan = null;
    peramban.lepas();
    dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    const b = pasang({ url: `/verifikasi/${NOMOR_LAIN}`, jawab: () => jawabDokumen() });
    await sampai(() => tag('input').length === 1, 'formulir');
    assert.equal(tombol().hasAttribute('disabled'), true, 'tombol terkunci sejak pemasangan');
    assert.match(teks(), /Coba lagi dalam \d+ detik/);
    await ketik('cdef ghjk mnpq');
    kirimForm();
    await stabil();
    assert.equal(b.panggilan.length, 0, 'tidak ada GET selama tenggat');
    assert.equal(tag('input').length, 1, 'tetap di formulir');
  });

  it('tenggat dijadwalkan terhadap batas absolut: tombol terbuka oleh timer batas walau tick satu detik tidak berjalan', async () => {
    // Hanya setTimeout dan Date yang ditiru; interval nyata tidak sempat berdetak di dalam uji ini.
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-12T00:00:00Z') });
    const a = pasang({ jawab: jawab429(30) });
    await sampai(() => sisaTeks() !== undefined, 'tenggat');
    lingkungan.bongkar();
    lingkungan = null;
    peramban.lepas();
    dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    assert.equal(a.panggilan.length, 1);
    pasang({ url: `/verifikasi/${NOMOR_LAIN}`, jawab: () => jawabDokumen() });
    await sampai(() => tag('input').length === 1 && tombol().hasAttribute('disabled'), 'formulir terkunci');
    await stabil(); // efek pasif (pemasangan timer batas) harus sudah berjalan sebelum waktu dimajukan
    mock.timers.tick(31_000);
    await sampai(() => !tombol().hasAttribute('disabled'), 'tombol terbuka oleh timer batas');
    assert.doesNotMatch(teks(), /Coba lagi dalam/);
  });

  it('pembersihan: tick dan timer batas dicabut saat dilepas', async () => {
    const asli = {
      si: globalThis.setInterval, ci: globalThis.clearInterval, st: globalThis.setTimeout, ct: globalThis.clearTimeout,
    };
    const aktif = new Set();
    globalThis.setInterval = (fn, ms, ...a) => { const id = asli.si(fn, ms, ...a); if (ms === 1000) aktif.add(id); return id; };
    globalThis.clearInterval = (id) => { aktif.delete(id); return asli.ci(id); };
    globalThis.setTimeout = (fn, ms, ...a) => { const id = asli.st(fn, ms, ...a); if (ms >= 1000) aktif.add(id); return id; };
    globalThis.clearTimeout = (id) => { aktif.delete(id); return asli.ct(id); };
    try {
      const l = pasang({ jawab: jawab429(30) });
      await sampai(() => aktif.size >= 2, 'interval dan timer batas terpasang');
      l.bongkar();
      lingkungan = null;
      assert.equal(aktif.size, 0, 'tidak ada timer tersisa');
    } finally {
      [...aktif].forEach((id) => { asli.ci(id); asli.ct(id); });
      Object.assign(globalThis, { setInterval: asli.si, clearInterval: asli.ci, setTimeout: asli.st, clearTimeout: asli.ct });
    }
  });

  it('503: pesan coba lagi dan tombol Coba lagi yang mengirim GET baru', async () => {
    let n = 0;
    const l = pasang({ jawab: () => { n += 1; return n === 1 ? { status: 503, headers: {}, data: { kode: 'LAYANAN_SIBUK' } } : jawabDokumen(); } });
    await sampai(() => /Layanan sedang sibuk\. Coba lagi beberapa saat lagi\./.test(teks()), 'pesan sibuk');
    assert.equal(jalan(dom.akar, (e) => e.getAttribute('role') === 'alert').length, 1);
    assert.equal(tombol().hasAttribute('disabled'), false);
    tombol().klik();
    await tungguAsli();
    assert.equal(l.panggilan.length, 2);
  });

  it('galat jaringan: pesan umum tanpa nomor, kode, atau URL', async () => {
    pasang({ jawab: () => new Error(`gagal http://api.tiruan.test/api/v1/public/verifikasi-dokumen/${NOMOR}?kode=${KODE}`) });
    await sampai(() => /Pemeriksaan belum berhasil/.test(teks()), 'pesan umum');
    assert.equal(/kode=|api\.tiruan/.test(teks()), false);
  });
});

describe('rute', () => {
  it('/verifikasi tanpa nomor memasang isian nomor, bukan 404, tanpa permintaan apa pun', async () => {
    jaringanLangsung.length = 0;
    const l = pasang({ url: '/verifikasi', jawab: () => jawabDokumen() });
    await sampai(() => tag('form').length === 1, 'isian nomor');
    await stabil();
    assert.ok(!teks().includes('HALAMAN-404'));
    assert.equal(tag('h1')[0].textContent, 'Verifikasi Dokumen');
    assert.equal(tag('input').length, 1, 'satu isian');
    assert.equal(globalThis.__bidang.placeholder, 'ABN-2026-XXXX-XXXX-XXXX');
    assert.equal(tombol().textContent, 'Periksa');
    assert.ok(jalan(document.documentElement, (e) => e.tagName === 'META' && e.atribut.get('name') === 'robots').length >= 1, 'noindex');
    assert.equal(l.panggilan.length, 0);
    assert.deepEqual(jaringanLangsung, []);
  });
});

describe('cakupan kanonik jalur (BrowserRouter produksi dan lokasi bersama)', () => {
  const VARIASI = {
    'awalan huruf besar': `/VERIFIKASI/${NOMOR}`,
    'awalan campuran': `/Verifikasi/${NOMOR}`,
    'awalan tersandi persen': `/%76erifikasi/${NOMOR}`,
    'dua garis miring penutup': `${JALUR}//`,
    'satu garis miring penutup': `${JALUR}/`,
    'garis miring ganda di tengah': `/verifikasi//${NOMOR}`,
    'nomor tersandi sebagian': '/verifikasi/ABN-2026-HMPQ-RSTV-WXY%5A',
  };

  for (const [nama, jalur] of Object.entries(VARIASI)) {
    it(`${nama}: kode ditangkap, URL kanonik tanpa hash, satu GET berkode, router tidak pernah melihat kode`, async () => {
      const l = pasang({ url: `${jalur}#kode=${KODE_POLOS.toLowerCase()}`, jawab: menurutKode });
      assert.match(peramban.url(), /^\/verifikasi\/[^/?#]+$/, 'URL dikanonikkan sebelum router membaca');
      await tungguAsli();
      assert.equal(l.panggilan.length, 1);
      assert.deepEqual(l.panggilan[0].params, { kode: KODE });
      assert.equal(l.panggilan[0].jalur, `/api/v1/public/verifikasi-dokumen/${NOMOR}`);
      assert.ok(globalThis.__lokasiRouter.length > 0);
      assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === '' && x.search === ''), 'useLocation tidak pernah memuat kode');
      assert.equal(adaKode(semuaTeksDokumen()), false);
      assert.equal(adaKode(log.join('\n')), false);
    });
  }

  it('percent-encoding rusak: diganti ke penolakan tetap sebelum router mencocokkan; konsol tanpa nomor atau kode; tanpa GET', async () => {
    for (const jalur of [`/verifikasi/${NOMOR}%ZZ`, `/verifikasi/${NOMOR}%E0%A4%A`, '/VERIFIKASI/%']) {
      const state = { idx: 3, key: 'asal', usr: null };
      const l = pasang({ url: `${jalur}#kode=${KODE_POLOS.toLowerCase()}`, jawab: () => jawabDokumen(), stateAwal: state });
      await tunggu404();
      await stabil();
      assert.equal(peramban.url(), '/verifikasi/tidak-sah', jalur);
      assert.equal(l.panggilan.length, 0);
      assert.equal(tag('input').length, 0, 'tanpa formulir');
      assert.equal(peramban.riwayat.state.key, 'asal', 'state riwayat dipertahankan');
      assert.equal(log.join('\n').includes('ABN'), false, 'React Router tidak mencetak nomor mentah');
      assert.equal(log.join('\n').includes('%ZZ'), false);
      assert.equal(adaKode(log.join('\n')), false);
      assert.equal(adaKode(semuaTeksDokumen()), false);
      assert.ok(globalThis.__lokasiRouter.every((x) => !x.pathname.includes('%ZZ') && x.hash === ''));
      lingkungan.bongkar();
      lingkungan = null;
      peramban.lepas();
      globalThis.__lokasiRouter = [];
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });

  it('popstate ke entri dengan jalur kapital berkode (entri pulihan): dikanonikkan dan diperiksa', async () => {
    const l = pasang({ url: JALUR, jawab: menurutKode });
    await sampai(() => tag('input').length === 1, 'formulir');
    peramban.isiEntri(`/VERIFIKASI/${NOMOR}//#kode=${KODE_POLOS}`);
    peramban.mundur();
    await tungguAsli();
    assert.equal(l.panggilan.length, 1);
    assert.match(peramban.url(), /^\/verifikasi\/[^/?#]+$/);
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === ''));
  });
});

describe('navigasi internal PUSH dan REPLACE dengan #kode= (useNavigate dari BrowserRouter produksi)', () => {
  it('PUSH ke nomor yang sama: URL dan useLocation bersih, kode diperiksa (GET kedua), hasil lama diganti', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    globalThis.__lokasiRouter = [];
    l.navigate(`${JALUR}#kode=zzzzzzzzzzzz`);
    await tunggu404();
    assert.equal(peramban.url(), JALUR);
    assert.equal(l.panggilan.length, 2);
    assert.deepEqual(l.panggilan[1].params, { kode: KODE_TOLAK });
    assert.ok(globalThis.__lokasiRouter.length > 0);
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === ''), 'router tidak pernah melihat kode dari PUSH');
    assert.ok(peramban.semuaUrl().every((u) => !/kode/i.test(u)));
    assert.equal(adaKode(semuaTeksDokumen()) || semuaTeksDokumen().includes('ZZZZ'), false);
    await stabil();
    assert.equal(l.panggilan.length, 2, 'tepat satu GET per navigasi');
  });

  it('REPLACE (replace: true) ke nomor yang sama dengan jalur kapital: dibersihkan, dikanonikkan, diperiksa', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    globalThis.__lokasiRouter = [];
    const entri = peramban.semuaUrl().length;
    l.navigate(`/VERIFIKASI/${NOMOR}/#kode=zzzzzzzzzzzz`, { replace: true });
    await tunggu404();
    assert.equal(peramban.url(), JALUR);
    assert.equal(peramban.semuaUrl().length, entri, 'replace tidak menambah entri');
    assert.equal(l.panggilan.length, 2);
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === ''));
  });

  it('PUSH ke NOMOR LAIN berkode: dibersihkan, satu GET untuk nomor baru', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    l.navigate(`/verifikasi/${NOMOR_LAIN}#kode=${KODE_POLOS}`);
    await sampai(() => l.panggilan.length === 2 && teks().includes(NOMOR_LAIN) && teks().includes('Dokumen asli'), 'nomor baru');
    assert.equal(peramban.url(), `/verifikasi/${NOMOR_LAIN}`);
    assert.equal(l.panggilan[1].jalur, `/api/v1/public/verifikasi-dokumen/${NOMOR_LAIN}`);
    assert.ok(globalThis.__lokasiRouter.every((x) => x.hash === ''));
  });

  it('PUSH ke jalur lain dan ke jangkar tidak diubah sedikit pun', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    l.navigate('/halaman-lain?x=1#kode=abcdefghjkmn');
    await sampai(() => teks().includes('HALAMAN-404'), 'halaman lain');
    assert.equal(peramban.url(), '/halaman-lain?x=1#kode=abcdefghjkmn', 'jalur lain: URL apa adanya');
    assert.equal(l.panggilan.length, 1);
  });

  it('PUSH ke nomor dengan percent-encoding rusak: diganti ke penolakan tetap, konsol tanpa nomor', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    log.length = 0;
    l.navigate(`/verifikasi/${NOMOR}%ZZ#kode=${KODE_POLOS}`);
    await tunggu404();
    assert.equal(peramban.url(), '/verifikasi/tidak-sah');
    assert.equal(l.panggilan.length, 1);
    assert.equal(log.join('\n').includes('ABN'), false);
  });
});

describe('titipan terikat pada entri riwayat (pemasangan halaman ditahan)', () => {
  it('buka fragmen berkode, kembali ke entri TANPA kode (nomor sama) saat halaman belum terpasang, lalu lepaskan: tanpa GET berkode, formulir', async () => {
    const l = pasang({ url: JALUR, tahan: true, jawab: menurutKode });
    await stabil();
    assert.equal(tag('input').length, 0, 'halaman ditahan');
    peramban.navigasiFragmen(`${JALUR}#kode=${KODE_POLOS}`);
    assert.equal(peramban.url(), JALUR);
    peramban.mundur();
    await stabil();
    globalThis.__lepasTahan();
    await sampai(() => tag('input').length === 1, 'formulir');
    await stabil();
    assert.equal(l.panggilan.length, 0, 'tidak ada GET berkode dari entri yang sudah ditinggalkan');
    assert.doesNotMatch(teks(), /Dokumen asli/);
    assert.equal(m.penangkapKode.ambil(NOMOR), undefined);
  });

  it('kontrol positif: tanpa meninggalkan entri, halaman yang terlambat terpasang tetap memakai kode miliknya', async () => {
    const l = pasang({ url: `${JALUR}#kode=${KODE_POLOS}`, tahan: true, jawab: menurutKode });
    await stabil();
    assert.equal(l.panggilan.length, 0);
    globalThis.__lepasTahan();
    await tungguAsli();
    assert.equal(l.panggilan.length, 1);
    assert.deepEqual(l.panggilan[0].params, { kode: KODE });
  });

  it('titipan yang tidak pernah dipakai kedaluwarsa oleh timer aktif (tanpa dibaca): halaman terlambat tidak mengirim GET', async () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse('2026-12-12T00:00:00Z') });
    const l = pasang({ url: `${JALUR}#kode=${KODE_POLOS}`, tahan: true, jawab: menurutKode });
    await stabil();
    mock.timers.tick(31_000);
    globalThis.__lepasTahan();
    await sampai(() => tag('input').length === 1, 'formulir');
    await stabil();
    assert.equal(l.panggilan.length, 0);
  });
});

describe('parameter kode di query dan di posisi mana pun pada hash (BrowserRouter produksi)', () => {
  it('?kode=...#atas dan ?x=1&kode=...: kode dihapus dari URL dan dari useLocation, parameter lain dan jangkar dipertahankan, tanpa GET', async () => {
    for (const [awal, akhir] of [[`${JALUR}?kode=${KODE_POLOS}#atas`, `${JALUR}#atas`], [`${JALUR}?x=1&kode=${KODE_POLOS}`, `${JALUR}?x=1`]]) {
      const l = pasang({ url: awal, jawab: menurutKode });
      await sampai(() => tag('input').length === 1, 'formulir');
      await stabil();
      assert.equal(peramban.url(), akhir, awal);
      assert.equal(l.panggilan.length, 0, 'query tidak dipakai sebagai kode');
      assert.ok(globalThis.__lokasiRouter.length > 0);
      assert.ok(globalThis.__lokasiRouter.every((x) => !/kode/i.test(x.search) && !/kode/i.test(x.hash)), 'useLocation tidak pernah memuat kode');
      assert.equal(adaKode(semuaTeksDokumen()), false);
      lingkungan.bongkar();
      lingkungan = null;
      peramban.lepas();
      globalThis.__lokasiRouter = [];
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });

  it('navigate("#a#kode=...") dari layar hasil: URL dan useLocation bersih, hasil lama dikosongkan, penolakan seragam, tanpa GET berkode', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    globalThis.__lokasiRouter = [];
    l.navigate(`#a#kode=${'x'.repeat(40)}`);
    await tunggu404();
    assert.equal(peramban.url(), JALUR);
    assert.doesNotMatch(teks(), /Dokumen asli/);
    assert.equal(l.panggilan.length, 1);
    assert.ok(globalThis.__lokasiRouter.length > 0);
    assert.ok(globalThis.__lokasiRouter.every((x) => !/kode/i.test(x.hash) && !/kode/i.test(x.search)));
  });

  it('navigate("#a#kode=<sah>") dari layar hasil: dianggap tautan berkode (satu GET berkode), URL bersih', async () => {
    const l = pasang({ url: `${JALUR}#kode=zzzzzzzzzzzz`, jawab: menurutKode });
    await tunggu404();
    globalThis.__lokasiRouter = [];
    l.navigate(`#a#kode=${KODE_POLOS}`);
    await tungguAsli();
    assert.equal(l.panggilan.length, 2);
    assert.deepEqual(l.panggilan[1].params, { kode: KODE });
    assert.equal(peramban.url(), JALUR);
    assert.ok(globalThis.__lokasiRouter.every((x) => !/kode/i.test(x.hash)));
  });

  it('popstate ke entri pulihan dengan ?kode= dan #a&kode=: dibersihkan sebelum router membaca', async () => {
    const l = pasang({ url: JALUR, jawab: menurutKode });
    await sampai(() => tag('input').length === 1, 'formulir');
    peramban.isiEntri(`${JALUR}?kode=zzzz#a&kode=${KODE_POLOS}`);
    peramban.mundur();
    await tungguAsli();
    assert.equal(peramban.url(), JALUR);
    assert.equal(l.panggilan.length, 1);
    assert.ok(globalThis.__lokasiRouter.every((x) => !/kode/i.test(x.hash) && !/kode/i.test(x.search)));
  });
});

describe('kanonikalisasi hanya untuk rute VD-W sebenarnya (tepat dua segmen)', () => {
  it('/verifikasi/x/extra dan /verifikasi/x/extra% dengan #kode=: jatuh ke wildcard 404, URL tidak diubah ke /verifikasi/tidak-sah, tanpa GET', async () => {
    for (const jalur of ['/verifikasi/x/extra', '/verifikasi/x/extra%', `/verifikasi/${NOMOR}/extra`, `/verifikasi/${NOMOR}/%ZZ`]) {
      const awal = `${jalur}#kode=${KODE_POLOS}`;
      const l = pasang({ url: awal, jawab: () => jawabDokumen() });
      await sampai(() => teks().includes('HALAMAN-404'), `wildcard untuk ${jalur}`);
      await stabil();
      assert.equal(peramban.url(), awal, 'URL tidak berubah sedikit pun');
      assert.equal(l.panggilan.length, 0);
      assert.equal(tag('input').length, 0);
      lingkungan.bongkar();
      lingkungan = null;
      peramban.lepas();
      globalThis.__lokasiRouter = [];
      dom.akar.childNodes.slice().forEach((c) => dom.akar.removeChild(c));
    }
  });
});

describe('titipan digugurkan oleh operasi riwayat berikutnya (identitas entri bukan key milik pemanggil)', () => {
  it('pushState(history.state, "", jalurTanpaKode) untuk nomor sama saat halaman ditahan: TIDAK ada GET berkode, formulir', async () => {
    const l = pasang({ url: `${JALUR}#kode=${KODE_POLOS}`, tahan: true, stateAwal: { idx: 0, key: 'asal', usr: null }, jawab: menurutKode });
    await stabil();
    window.history.pushState(window.history.state, '', JALUR);
    await stabil();
    globalThis.__lepasTahan();
    await sampai(() => tag('input').length === 1, 'formulir');
    await stabil();
    assert.equal(l.panggilan.length, 0);
    assert.doesNotMatch(teks(), /Dokumen asli/);
  });

  it('dua replaceState dengan state sama (pindah halaman lalu kembali) saat halaman ditahan: TIDAK ada GET berkode', async () => {
    const l = pasang({ url: `${JALUR}#kode=${KODE_POLOS}`, tahan: true, stateAwal: { idx: 0, key: 'asal', usr: null }, jawab: menurutKode });
    await stabil();
    const state = window.history.state;
    window.history.replaceState(state, '', '/halaman-lain');
    window.history.replaceState(state, '', JALUR);
    await stabil();
    globalThis.__lepasTahan();
    await sampai(() => tag('input').length === 1, 'formulir');
    await stabil();
    assert.equal(l.panggilan.length, 0);
  });

  it('REPLACE inisialisasi React Router (state tanpa idx, tanpa URL) TIDAK menggugurkan: halaman yang ditahan tetap memakai kodenya', async () => {
    const l = pasang({ url: `${JALUR}#kode=${KODE_POLOS}`, tahan: true, jawab: menurutKode });
    await stabil();
    assert.ok(peramban.panggilanGanti.some((p) => p.url === null), 'router menjalankan replaceState inisialisasi tanpa URL');
    globalThis.__lepasTahan();
    await tungguAsli();
    assert.equal(l.panggilan.length, 1);
    assert.deepEqual(l.panggilan[0].params, { kode: KODE });
  });

  it('state primitif dan array pada navigasi berkode lewat history diteruskan apa adanya, hasil tetap diperiksa', async () => {
    const l = pasang({ jawab: menurutKode });
    await tungguAsli();
    window.history.pushState('state-teks', '', `${JALUR}#kode=zzzzzzzzzzzz`);
    await tunggu404();
    assert.equal(window.history.state, 'state-teks');
    window.history.replaceState([1, 2, 3], '', `${JALUR}#kode=${KODE_POLOS}`);
    await tungguAsli();
    assert.deepEqual(window.history.state, [1, 2, 3]);
    assert.equal(l.panggilan.length, 3);
    assert.equal(peramban.url(), JALUR);
  });
});

describe('/verifikasi: isian nomor dokumen', () => {
  const bukaCari = async () => {
    jaringanLangsung.length = 0;
    const l = pasang({ url: '/verifikasi', jawab: () => jawabDokumen() });
    await sampai(() => tag('form').length === 1, 'isian nomor');
    return l;
  };
  const kirimNomor = async (nilai) => {
    globalThis.__bidang.onChange({ target: { value: nilai } });
    await sampai(() => globalThis.__bidang.value === nilai, 'ketikan diterapkan');
    kirimForm();
  };

  it('kontrol: perekam jaringan menangkap permintaan klien HTTP bawaan', async () => {
    jaringanLangsung.length = 0;
    await m.periksaDokumen(NOMOR, KODE);
    assert.equal(jaringanLangsung.length, 1);
    assert.match(jaringanLangsung[0], /verifikasi-dokumen|ABN-2026/);
  });

  for (const [nama, masukan] of [
    ['bentuk baku', NOMOR],
    ['huruf kecil dan spasi', '  abn 2026 hmpq rstv wxyz  '],
    ['tanpa tanda hubung', 'abn2026hmpqrstvwxyz'],
    ['tanda hubung ganda dan en dash', 'ABN--2026\u2013HMPQ - RSTV--WXYZ'],
  ]) {
    it(`nomor sah (${nama}) membuka /verifikasi/:nomor yang meminta kode cek`, async () => {
      const l = await bukaCari();
      await kirimNomor(masukan);
      await sampai(() => peramban.url() === JALUR && teks().includes('Kode cek'), 'halaman nomor');
      await stabil();
      assert.ok(teks().includes(`Nomor dokumen: ${NOMOR}`));
      assert.equal(globalThis.__bidang.label, 'Kode cek');
      assert.equal(l.panggilan.length, 0, 'belum ada permintaan sebelum kode dikirim');
      assert.deepEqual(jaringanLangsung, []);
    });
  }

  it('dua langkah lengkap: nomor lalu kode cek menghasilkan satu GET dan hasil dokumen', async () => {
    const l = await bukaCari();
    await kirimNomor(NOMOR.toLowerCase());
    await sampai(() => globalThis.__bidang.label === 'Kode cek' && tag('form').length === 1, 'isian kode');
    await ketik(KODE_POLOS);
    kirimForm();
    await tungguAsli();
    assert.equal(l.panggilan.length, 1);
    assert.match(l.panggilan[0].jalur, new RegExp(NOMOR));
    assert.deepEqual(l.panggilan[0].params, { kode: KODE });
  });

  for (const [nama, masukan, pesan] of [
    ['kosong', '   ', /Masukkan nomor dokumen/],
    ['terlalu pendek', 'ABN-2026-HMPQ-RSTV', /belum sesuai/],
    ['terlalu panjang', `${NOMOR}A`, /belum sesuai/],
    ['huruf O dan angka 0 di luar alfabet', 'ABN-2026-OOOO-RSTV-WXYZ', /belum sesuai/],
    ['awalan lain', 'XYZ-2026-HMPQ-RSTV-WXYZ', /belum sesuai/],
    ['percobaan jalur', '../login', /belum sesuai/],
  ]) {
    it(`nomor tidak sah (${nama}): pesan di bawah isian, tidak berpindah, tanpa jaringan`, async () => {
      const l = await bukaCari();
      await kirimNomor(masukan);
      await sampai(() => jalan(dom.akar, (e) => e.atribut.get('role') === 'alert').length === 1, 'pesan galat');
      await stabil();
      assert.match(jalan(dom.akar, (e) => e.atribut.get('role') === 'alert')[0].textContent, pesan);
      assert.equal(tag('input')[0].atribut.get('aria-invalid'), 'true');
      assert.equal(peramban.url(), '/verifikasi');
      assert.equal(l.panggilan.length, 0);
      assert.deepEqual(jaringanLangsung, []);
    });
  }
});
