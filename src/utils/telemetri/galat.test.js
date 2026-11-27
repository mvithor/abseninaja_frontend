import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { adalahGalatDiharapkan, adalahGalatMuatPotongan, cobaMuatUlangOtomatis, JEDA_MUAT_ULANG_MS } from './galat.js';

const axiosGalat = (status, data, tambahan = {}) => Object.assign(new Error(`Request failed with status code ${status}`), {
  name: 'AxiosError', isAxiosError: true, config: {}, request: {}, response: { status, data, headers: {} }, ...tambahan,
});

describe('adalahGalatDiharapkan', () => {
  const diharapkan = [
    ['401', axiosGalat(401, {})],
    ['4xx dengan msg', axiosGalat(400, { msg: 'NIS sudah dipakai' })],
    ['4xx dengan message', axiosGalat(422, { message: 'Data tidak sah' })],
    ['4xx dengan kode', axiosGalat(409, { kode: 'SUDAH_ADA' })],
    ['4xx unduhan berbadan blob JSON', axiosGalat(404, new Blob(['{}']), { response: { status: 404, data: new Blob(['{}']), headers: { 'content-type': 'application/json' } } })],
    ['503 saklar WhatsApp', axiosGalat(503, { kode: 'WHATSAPP_NONAKTIF' })],
    ['putus jaringan', Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK', request: {} })],
    ['batas waktu', Object.assign(new Error('timeout'), { isAxiosError: true, code: 'ECONNABORTED', request: {} })],
    ['dibatalkan axios', Object.assign(new Error('canceled'), { name: 'CanceledError', code: 'ERR_CANCELED' })],
    ['dibatalkan peramban', Object.assign(new Error('aborted'), { name: 'AbortError' })],
    ['token kedaluwarsa lokal', new Error('Token expired')],
    ['tidak pernah dikirim', Object.assign(new Error('x'), { tanpaKirim: true })],
    ['fetch luring', new TypeError('Failed to fetch')],
    ['fetch luring Safari', new TypeError('Load failed')],
    ['bising ResizeObserver', new Error('ResizeObserver loop completed with undelivered notifications.')],
  ];
  for (const [nama, galat] of diharapkan) {
    it(`tidak dikirim: ${nama}`, () => assert.equal(adalahGalatDiharapkan(galat), true));
  }

  const aplikasi = [
    ['500', axiosGalat(500, { msg: 'Gagal' })],
    ['502 HTML', axiosGalat(502, '<html>')],
    ['503 tanpa kode saklar', axiosGalat(503, { msg: 'Redis' })],
    ['4xx tanpa pesan', axiosGalat(404, { error: 'Endpoint not found' })],
    ['konfigurasi axios salah', Object.assign(new Error('x'), { isAxiosError: true, code: 'ERR_BAD_OPTION' })],
    ['bug kode', new TypeError('x is not a function')],
    ['potongan gagal dimuat', new TypeError('Failed to fetch dynamically imported module: https://a/assets/x.js')],
    ['penolakan teks', 'rusak'],
    ['penolakan kosong', undefined],
  ];
  for (const [nama, galat] of aplikasi) {
    it(`dikirim: ${nama}`, () => assert.equal(adalahGalatDiharapkan(galat), false));
  }
});

describe('adalahGalatMuatPotongan', () => {
  it('mengenali pesan Chrome, Firefox, Safari, CSS Vite, dan webpack', () => {
    for (const galat of [
      new TypeError('Failed to fetch dynamically imported module: https://a/assets/x.js'),
      new TypeError('error loading dynamically imported module: https://a/assets/x.js'),
      new TypeError('Importing a module script failed.'),
      new Error('Unable to preload CSS for /assets/x.css'),
      Object.assign(new Error('x'), { name: 'ChunkLoadError' }),
    ]) assert.equal(adalahGalatMuatPotongan(galat), true, galat.message);
    assert.equal(adalahGalatMuatPotongan(new TypeError('Failed to fetch')), false);
    assert.equal(adalahGalatMuatPotongan(null), false);
  });
});

describe('cobaMuatUlangOtomatis', () => {
  const gudang = () => {
    const isi = new Map();
    return { getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, String(v)) };
  };

  it('sekali saja dalam satu jeda, sehingga tidak ada perulangan', () => {
    const penyimpanan = gudang();
    const muat = (kini) => cobaMuatUlangOtomatis({ daring: true, penyimpanan: () => penyimpanan, kini });
    assert.equal(muat(1_000_000), true);
    assert.equal(muat(1_000_500), false);
    assert.equal(muat(1_000_000 + JEDA_MUAT_ULANG_MS - 1), false);
    assert.equal(muat(1_000_000 + JEDA_MUAT_ULANG_MS + 1), true);
  });

  it('tidak saat luring', () => {
    assert.equal(cobaMuatUlangOtomatis({ daring: false, penyimpanan: gudang, kini: 1 }), false);
  });

  it('tidak bila penyimpanan tidak dapat dibaca atau tidak menyimpan', () => {
    const ditolak = () => { throw new Error('SecurityError'); };
    const bisu = () => ({ getItem: () => null, setItem: () => {} });
    assert.equal(cobaMuatUlangOtomatis({ daring: true, penyimpanan: ditolak, kini: 1 }), false);
    assert.equal(cobaMuatUlangOtomatis({ daring: true, penyimpanan: bisu, kini: 1 }), false);
  });
});
