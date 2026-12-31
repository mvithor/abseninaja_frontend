// Penanda Portal Wali pada setiap permintaan ke rute ponsel. Klien, sesi, dan axios NYATA; hanya jaringan dan
// penyimpanan yang tiruan. Server memecah `X-Client-Features` pada koma atau spasi dan mencocokkan token persis.
import { Buffer } from 'node:buffer';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji } from '../../utils/ujiKomponen.js';

const PORTAL = 'portal-wali-v1';
const PILIH = 'wali-pilih-anak-v1';
const USER = 7;

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const TOKEN = `${b64({ alg: 'none' })}.${b64({ exp: 4102444800, userId: USER })}.x`;

const isi = new Map();
let asli;
let m;
let kiriman;

before(async () => {
  asli = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (k) => isi.get(k) ?? null,
      setItem: (k, v) => { isi.set(k, String(v)); },
      removeItem: (k) => { isi.delete(k); },
    },
  });
  m = await muatModulUji({
    api: 'src/components/wali-mobile/apiMobile.js',
    sesi: 'src/components/wali-mobile/sesiMobile.js',
    konfig: 'src/components/wali-mobile/mobileConfig.js',
  }, { tiruan: { 'utils/axiosInstance$': 'export const forceLogout = () => {};' } });
  m.api.default.defaults.adapter = async (config) => {
    kiriman.push(config);
    const data = String(config.url).endsWith('/login') ? { accessToken: TOKEN } : {};
    return { status: 200, statusText: 'OK', headers: {}, data, config };
  };
  m.sesi.aturPemilikSesiMobile(USER);
});

after(() => {
  if (asli) Object.defineProperty(globalThis, 'localStorage', asli);
  else delete globalThis.localStorage;
});

beforeEach(() => {
  kiriman = [];
  isi.clear();
  m.sesi.simpanSesiMobile({ accessToken: TOKEN, userId: USER });
});

// Seperti server: nama header tidak peka kapital, nilai dipecah pada koma atau spasi.
const penanda = (config) => {
  const nama = Object.keys(config.headers.toJSON()).filter((k) => k.toLowerCase() === 'x-client-features');
  assert.equal(nama.length, 1, 'tepat satu header X-Client-Features');
  return String(config.headers[nama[0]]).split(/[\s,]+/).filter(Boolean);
};

describe('penanda portal-wali-v1', () => {
  it('masuk', async () => {
    assert.equal(await m.api.masukMobile({ email: 'w@contoh.id', password: 'sandi' }), true);
    assert.equal(kiriman[0].url, `${m.konfig.MOBILE_AUTH}/login`);
    assert.deepEqual(penanda(kiriman[0]), [PORTAL]);
  });

  it('keluar, dengan tokennya sendiri', async () => {
    await m.api.keluarMobile();
    assert.equal(kiriman[0].url, `${m.konfig.MOBILE_AUTH}/logout`);
    assert.equal(kiriman[0].headers.Authorization, `Bearer ${TOKEN}`);
    assert.ok(kiriman[0].headers['x-device-id']);
    assert.deepEqual(penanda(kiriman[0]), [PORTAL]);
  });

  it('data tanpa penanda lain (server lama): hanya penanda portal', async () => {
    await m.api.default.get(`${m.konfig.MOBILE_API}/tugas-mapel-anak`);
    assert.equal(kiriman[0].headers.Authorization, `Bearer ${TOKEN}`);
    assert.deepEqual(penanda(kiriman[0]), [PORTAL]);
  });

  it('data dengan pilih anak: digabung, dan tajuk bersama tidak berubah', async () => {
    const opsi = { headers: m.konfig.TAJUK_PILIH_ANAK };
    await m.api.default.get(`${m.konfig.MOBILE_API}/tugas-mapel-anak`, opsi);
    await m.api.default.put(`${m.konfig.MOBILE_API}/akun/update`, new FormData(), opsi);
    await m.api.default.get('/api/v1/mobile/berkas/tugas-lampiran/1', { responseType: 'blob' });
    assert.deepEqual(penanda(kiriman[0]), [PILIH, PORTAL]);
    assert.deepEqual(penanda(kiriman[1]), [PILIH, PORTAL]);
    assert.deepEqual(penanda(kiriman[2]), [PORTAL]);
    assert.deepEqual({ ...m.konfig.TAJUK_PILIH_ANAK }, { 'X-Client-Features': PILIH });
  });

  it('tidak menggandakan token atau header', async () => {
    for (const headers of [
      { 'X-Client-Features': PORTAL },
      { 'x-client-features': `${PILIH} ${PORTAL}` },
      { 'X-Client-Features': `${PORTAL},${PILIH}` },
    ]) {
      await m.api.default.get(`${m.konfig.MOBILE_API}/akun`, { headers });
    }
    assert.deepEqual(kiriman.map(penanda), [[PORTAL], [PILIH, PORTAL], [PORTAL, PILIH]]);
  });
});
