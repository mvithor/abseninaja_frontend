// Klien API publik: dijalankan lewat axios SUNGGUHAN dengan adapter tiruan di bawahnya, sehingga `validateStatus`,
// serialisasi `params`, dan header yang sebenarnya terkirim ikut teruji.
import test, { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { bundelUji } from './bundelUji.js';
import { pasangDomUji } from '../../utils/ujiDom.js';

let m;
before(async () => {
  m = await bundelUji(`
    import axios, { AxiosError } from 'axios';
    export * from 'src/apps/verifikasi-dokumen/apiVerifikasiDokumen.js';
    export { axios, AxiosError };
  `, { env: { VITE_API_URL: 'http://api.tiruan.test' } });
});

const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';
const KODE_POLOS = 'ABCDEFGHJKMN';
const KODE = 'ABCD-EFGH-JKMN';
const dokumen = (status = 'VALID') => ({
  data: {
    status, jenis: 'JURNAL_KBM_SEMESTER', jenis_label: 'Jurnal Kegiatan Belajar Mengajar satu semester', judul: 'Jurnal KBM Uji',
    sekolah: { nama: 'SMP Uji' }, periode: { mulai: '2026-08-03', selesai: '2026-12-18' }, diterbitkan_pada: '2026-12-12T07:32:00.000Z',
    penerbit: { nama: 'Guru Uji', jabatan: null },
  },
});

let permintaan;
// Adapter: meniru jaringan. `jawab` mengembalikan { status, data, headers } atau melempar.
const pasangJaringan = (jawab) => {
  permintaan = [];
  m.klienVerifikasi.defaults.adapter = async (config) => {
    permintaan.push(config);
    const isi = await jawab(config);
    const respons = { data: isi.data ?? {}, status: isi.status, statusText: '', headers: isi.headers ?? {}, config, request: {} };
    if (config.validateStatus(respons.status)) return respons;
    throw new m.AxiosError(`Request failed with status code ${respons.status}`, 'ERR_BAD_RESPONSE', config, {}, respons);
  };
};
beforeEach(() => { permintaan = []; });

test('klien: konfigurasi tipis, tanpa interceptor dan tanpa kredensial', () => {
  const k = m.klienVerifikasi;
  assert.equal(k.defaults.baseURL, 'http://api.tiruan.test');
  assert.equal(k.defaults.withCredentials, false);
  assert.equal(k.defaults.withXSRFToken, false);
  assert.equal(k.defaults.xsrfCookieName, null);
  assert.equal(k.defaults.xsrfHeaderName, null);
  assert.equal(k.defaults.adapter, 'fetch', 'hanya Fetch, tanpa cadangan XHR: credentials omit benar-benar menghilangkan cookie origin sama');
  assert.equal(k.defaults.fetchOptions.redirect, 'error', 'pengalihan ditolak');
  assert.equal(k.defaults.timeout, 15000);
  assert.equal(k.interceptors.request.handlers.length, 0);
  assert.equal(k.interceptors.response.handlers.length, 0);
  assert.equal(JSON.stringify(k.defaults.headers).toLowerCase().includes('authorization'), false);
  for (const s of [200, 404, 429, 503]) assert.equal(k.defaults.validateStatus(s), true);
  for (const s of [301, 400, 401, 403, 500, 502]) assert.equal(k.defaults.validateStatus(s), false);
});

test('200 VALID: dokumen terstruktur; GET ke jalur publik dengan kode di query dan tanpa Authorization', async () => {
  pasangJaringan(() => ({ status: 200, data: dokumen('VALID') }));
  const hasil = await m.periksaDokumen(NOMOR, 'abcd efgh jkmn');
  assert.equal(hasil.jenis, 'ok');
  assert.equal(hasil.dokumen.status, 'VALID');
  assert.equal(hasil.dokumen.sekolah, 'SMP Uji');
  assert.equal(permintaan.length, 1);
  const [c] = permintaan;
  assert.equal(c.method, 'get');
  assert.equal(c.url, `/api/v1/public/verifikasi-dokumen/${NOMOR}`);
  assert.deepEqual(c.params, { kode: KODE });
  assert.equal(c.withCredentials, false);
  const kepala = JSON.stringify(c.headers.toJSON?.() ?? c.headers).toLowerCase();
  assert.equal(kepala.includes('authorization'), false);
  assert.equal(kepala.includes('bearer'), false);
  assert.equal(c.url.includes('kode'), false, 'kode tidak ikut jalur');
});

test('kode dinormalkan ke huruf besar dan strip 4-4-4 sebelum kirim', async () => {
  pasangJaringan(() => ({ status: 200, data: dokumen() }));
  await m.periksaDokumen(NOMOR, KODE_POLOS.toLowerCase());
  assert.equal(permintaan[0].params.kode, KODE);
});

test('200 DICABUT tetap hasil ok dengan status DICABUT', async () => {
  pasangJaringan(() => ({ status: 200, data: dokumen('DICABUT') }));
  const hasil = await m.periksaDokumen(NOMOR, KODE);
  assert.equal(hasil.jenis, 'ok');
  assert.equal(hasil.dokumen.status, 'DICABUT');
});

test('404 seragam: satu hasil untuk semua penolakan, tanpa membedakan sebab', async () => {
  pasangJaringan(() => ({ status: 404, data: { message: 'Dokumen tidak ditemukan atau kode tidak cocok.', kode: 'DOKUMEN_TIDAK_DITEMUKAN' } }));
  const a = await m.periksaDokumen(NOMOR, KODE);
  const b = await m.periksaDokumen('ABN-2026-ZZZZ-ZZZZ-ZZZZ', KODE);
  assert.deepEqual(a, { jenis: 'tidak-ditemukan' });
  assert.deepEqual(b, { jenis: 'tidak-ditemukan' });
});

test('masukan berbentuk salah (kode kosong atau pendek) ditolak lokal dengan hasil yang sama, tanpa permintaan', async () => {
  pasangJaringan(() => ({ status: 200, data: dokumen() }));
  for (const kode of ['', 'ABC', null, 'ABCD-EFGH-JK!N', 'ABCD-EFGH-JKMNP']) {
    assert.deepEqual(await m.periksaDokumen(NOMOR, kode), { jenis: 'tidak-ditemukan' });
  }
  assert.equal(permintaan.length, 0);
});

test('nomor di luar kontrak (titik, titik ganda, kosong, panjang, huruf di luar alfabet) ditolak sebelum URL dibangun', async () => {
  pasangJaringan(() => ({ status: 200, data: dokumen() }));
  for (const nomor of [
    '.', '..', '../', '../..', '%2e%2e', '', 'A'.repeat(200), 'ABN-2026-HMPQ-RSTV-WXYI', 'ABN-2026-HMPQ-RSTV-WXY0', 'ABN-2026-hmpq-rstv-wxyz',
    'ABN-2026-HMPQ-RSTV-WXYZ/../x', 'ABN-2026-HMPQ-RSTV-WXYZ?kode=ABCD-EFGH-JKMN', 'ABN-2026-HMPQ-RSTV', null, undefined, 42,
  ]) {
    assert.deepEqual(await m.periksaDokumen(nomor, KODE), { jenis: 'tidak-ditemukan' }, String(nomor).slice(0, 30));
  }
  assert.equal(permintaan.length, 0, 'tidak ada permintaan (dan tidak ada kode terkirim) untuk nomor tak sah');
  await m.periksaDokumen('ABN-2026-2345-6789-ABCD', KODE);
  assert.equal(permintaan.length, 1, 'nomor sah tetap dikirim');
  assert.equal(permintaan[0].url, '/api/v1/public/verifikasi-dokumen/ABN-2026-2345-6789-ABCD');
});

test('429: tunggu dari Retry-After (detik dan tanggal HTTP), bawaan bila tidak ada', async () => {
  pasangJaringan(() => ({ status: 429, data: { kode: 'TERLALU_BANYAK_PERMINTAAN' }, headers: { 'retry-after': '42' } }));
  assert.deepEqual(await m.periksaDokumen(NOMOR, KODE), { jenis: 'tunggu', detik: 42 });
  pasangJaringan(() => ({ status: 429, data: {}, headers: {} }));
  assert.deepEqual(await m.periksaDokumen(NOMOR, KODE), { jenis: 'tunggu', detik: 5 });
  pasangJaringan(() => ({ status: 429, data: {}, headers: { 'retry-after': '999999' } }));
  assert.deepEqual(await m.periksaDokumen(NOMOR, KODE), { jenis: 'tunggu', detik: 3600 });
});

test('503 menjadi sibuk', async () => {
  pasangJaringan(() => ({ status: 503, data: { kode: 'LAYANAN_SIBUK' } }));
  assert.deepEqual(await m.periksaDokumen(NOMOR, KODE), { jenis: 'sibuk' });
});

test('bentuk 200 rusak (status asing, bidang hilang, HTML, teks) menjadi galat bentuk, bukan dokumen', async () => {
  const rusak = [
    { data: { status: 'ASLI' } }, {}, '<html>proksi</html>', null, { data: { ...dokumen().data, judul: 7 } },
    { data: { ...dokumen().data, periode: { mulai: '2026-02-30', selesai: '2026-12-18' } } },
    { data: { ...dokumen().data, periode: { mulai: '2026-12-18', selesai: '2026-08-03' } } },
    { data: { ...dokumen().data, diterbitkan_pada: '2026-12-12' } },
    { data: { ...dokumen().data, penerbit: { nama: 'X', jabatan: 5 } } },
  ];
  for (const data of rusak) {
    pasangJaringan(() => ({ status: 200, data }));
    const hasil = await m.periksaDokumen(NOMOR, KODE);
    assert.equal(hasil.jenis, 'galat');
    assert.equal(typeof hasil.pesan, 'string');
  }
});

test('status lain (500, 401) dan galat jaringan menjadi galat dengan pesan umum tanpa URL, nomor, atau kode', async () => {
  const keluaran = [];
  for (const status of [500, 401, 400]) {
    pasangJaringan(() => ({ status, data: { message: `rahasia ${NOMOR} ${KODE}` } }));
    keluaran.push(await m.periksaDokumen(NOMOR, KODE));
  }
  pasangJaringan(() => { throw new m.AxiosError('Network Error', 'ERR_NETWORK'); });
  keluaran.push(await m.periksaDokumen(NOMOR, KODE));
  pasangJaringan(() => { throw new Error(`gagal ${m.klienVerifikasi.defaults.baseURL}/api/v1/public/verifikasi-dokumen/${NOMOR}?kode=${KODE}`); });
  keluaran.push(await m.periksaDokumen(NOMOR, KODE));
  pasangJaringan(() => { throw new m.AxiosError('timeout of 15000ms exceeded', 'ECONNABORTED'); });
  keluaran.push(await m.periksaDokumen(NOMOR, KODE));
  assert.equal(keluaran.length, 6);
  for (const hasil of keluaran) {
    assert.equal(hasil.jenis, 'galat');
    const teks = JSON.stringify(hasil);
    assert.equal(teks.includes(NOMOR), false);
    assert.equal(teks.includes(KODE), false);
    assert.equal(teks.includes(KODE_POLOS), false);
    assert.equal(/https?:|verifikasi-dokumen|kode=/i.test(teks), false);
  }
});

test('pembatalan: jenis batal, bukan galat', async () => {
  const kendali = new AbortController();
  pasangJaringan(async () => { kendali.abort(); throw new m.AxiosError('canceled', 'ERR_CANCELED'); });
  assert.deepEqual(await m.periksaDokumen(NOMOR, KODE, { signal: kendali.signal }), { jenis: 'batal' });
});

test('sumber klien: impor hanya axios dan aturan murni; tanpa interceptor, penyimpanan, atau konsol', () => {
  const sumber = readFileSync(fileURLToPath(new URL('./apiVerifikasiDokumen.js', import.meta.url)), 'utf8');
  const kode = sumber.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((baris) => !baris.trim().startsWith('//')).join('\n');
  const impor = [...kode.matchAll(/^import .* from '([^']+)';/gm)].map((x) => x[1]);
  assert.deepEqual(impor, ['axios', './aturanVerifikasi.js']);
  assert.doesNotMatch(kode, /axiosInstance|forceLogout|interceptors|localStorage|sessionStorage|console\./);
});

describe('tanpa kredensial dan XSRF pada konfigurasi akhir (adaptor fetch sungguhan, origin sama)', () => {
  let n;
  let dom;
  let diterima;
  before(async () => {
    // Lingkungan peramban harus ada SEBELUM axios dimuat (hasStandardBrowserEnv dihitung saat impor).
    dom = pasangDomUji();
    document.cookie = 'XSRF-TOKEN=segel-rahasia; sesi=cookie-sesi';
    n = await bundelUji(`export * from 'src/apps/verifikasi-dokumen/apiVerifikasiDokumen.js';`, { env: { VITE_API_URL: 'http://uji.test' } });
  });
  after(() => { dom.lepas(); delete globalThis.fetch; });

  const pasangFetch = () => {
    diterima = [];
    globalThis.fetch = async (permintaan) => {
      diterima.push(permintaan);
      return new Response(JSON.stringify({ data: dokumen().data }), { status: 200, headers: { 'content-type': 'application/json' } });
    };
  };

  it('cookie XSRF ada di dokumen, tetapi tidak ada header XSRF, Cookie, atau Authorization; credentials omit', async () => {
    pasangFetch();
    const hasil = await n.periksaDokumen(NOMOR, KODE);
    assert.equal(hasil.jenis, 'ok');
    assert.equal(diterima.length, 1);
    const r = diterima[0];
    assert.equal(r.url, `http://uji.test/api/v1/public/verifikasi-dokumen/${NOMOR}?kode=${KODE}`, 'origin sama dengan halaman');
    assert.equal(r.credentials, 'omit');
    assert.equal(r.referrerPolicy, 'no-referrer');
    assert.equal(r.cache, 'no-store');
    assert.equal(r.redirect, 'error');
    const kepala = [...r.headers.keys()].join(',').toLowerCase();
    assert.equal(/xsrf|csrf|cookie|authorization/.test(kepala), false, kepala);
  });

  it('pengalihan (redirect) ditolak oleh Fetch menjadi galat umum tanpa URL, nomor, atau kode', async () => {
    globalThis.fetch = async (permintaan) => {
      assert.equal(permintaan.redirect, 'error');
      throw new TypeError(`fetch failed: redirect ke https://lain.test/?${permintaan.url}`);
    };
    const hasil = await n.periksaDokumen(NOMOR, KODE);
    assert.equal(hasil.jenis, 'galat');
    assert.equal(JSON.stringify(hasil).includes('lain.test'), false);
    assert.equal(JSON.stringify(hasil).includes(KODE), false);
    assert.equal(JSON.stringify(hasil).includes(NOMOR), false);
  });

  it('kontrol positif: dengan bawaan axios, header XSRF terpasang pada origin sama (jadi uji ini memang dapat gagal)', async () => {
    pasangFetch();
    await n.klienVerifikasi.get('/api/v1/public/verifikasi-dokumen/x', {
      withXSRFToken: true, xsrfCookieName: 'XSRF-TOKEN', xsrfHeaderName: 'X-XSRF-TOKEN', withCredentials: true,
    });
    assert.equal(diterima[0].headers.get('x-xsrf-token'), 'segel-rahasia');
    assert.equal(diterima[0].credentials, 'include');
  });
});

describe('tanpa Fetch tidak ada cadangan XHR', () => {
  let tanpaFetch;
  let dom;
  let xhrDibuat;
  const fetchAsli = globalThis.fetch;
  before(async () => {
    dom = pasangDomUji();
    xhrDibuat = 0;
    globalThis.XMLHttpRequest = class XhrTiruan {
      constructor() { xhrDibuat += 1; }
      open() { xhrDibuat += 1; }
      send() { xhrDibuat += 1; }
    };
    // Axios menentukan dukungan Fetch saat dimuat: muat bundel tanpa Fetch.
    globalThis.fetch = undefined;
    tanpaFetch = await bundelUji(`export * from 'src/apps/verifikasi-dokumen/apiVerifikasiDokumen.js';`, { env: { VITE_API_URL: 'http://uji.test' } });
  });
  after(() => {
    globalThis.fetch = fetchAsli;
    delete globalThis.XMLHttpRequest;
    dom.lepas();
  });

  it('hasil galat umum tanpa permintaan apa pun: XMLHttpRequest tidak pernah dibuat atau dibuka', async () => {
    const hasil = await tanpaFetch.periksaDokumen(NOMOR, KODE);
    assert.equal(hasil.jenis, 'galat');
    assert.equal(xhrDibuat, 0);
    assert.equal(JSON.stringify(hasil).includes(NOMOR), false);
  });

  it('axios sendiri tidak berpindah ke XHR: klien.get langsung ditolak (adaptor fetch tak didukung)', async () => {
    await assert.rejects(() => tanpaFetch.klienVerifikasi.get(`/api/v1/public/verifikasi-dokumen/${NOMOR}`, { params: { kode: KODE } }));
    assert.equal(xhrDibuat, 0);
  });
});
