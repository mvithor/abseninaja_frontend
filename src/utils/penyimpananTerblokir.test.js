// Peramban yang memblokir data situs melempar SecurityError saat `window.localStorage` DIBACA (getternya), bukan baru saat
// metodenya dipanggil. Halaman masuk harus tetap tampil dan bisa dipakai oleh semua peran, dengan id perangkat sementara
// yang sama selama halaman itu dimuat. Modul yang dimuat di sini NYATA; hanya jaringan yang tiruan.
import { Buffer } from 'node:buffer';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from './ujiKomponen.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (klaim) => `${b64({ alg: 'none' })}.${b64({ exp: 4102444800, ...klaim })}.x`;

const lemparkan = () => { throw Object.assign(new Error('The operation is insecure.'), { name: 'SecurityError' }); };
const asli = {};

before(() => {
  ['window', 'localStorage', 'sessionStorage'].forEach((nama) => { asli[nama] = Object.getOwnPropertyDescriptor(globalThis, nama); });
  Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: { location: { pathname: '/login', href: '' }, addEventListener: () => {} } });
  [globalThis, globalThis.window].forEach((sasaran) => ['localStorage', 'sessionStorage'].forEach(
    (nama) => Object.defineProperty(sasaran, nama, { configurable: true, get: lemparkan }),
  ));
});

after(() => {
  Object.entries(asli).forEach(([nama, deskriptor]) => {
    if (deskriptor) Object.defineProperty(globalThis, nama, deskriptor);
    else delete globalThis[nama];
  });
});

/** Satu muatan halaman: bundel baru, jadi memori modul (termasuk id sementara) juga baru. */
async function muatHalaman() {
  const m = await muatModulUji({
    masuk: 'src/views/authentication/authForms/AuthLogin.jsx',
    toko: 'src/store/Store.js',
    mobile: 'src/components/wali-mobile/apiMobile.js',
    perangkat: 'src/utils/deviceId.js',
    pembekalan: 'src/apps/kepala-jurusan/pembekalan-pkl/sisaPembekalan.js',
    http: 'src/utils/axiosInstance.js',
    wali: 'src/apps/wali/pasangSesiWali.js',
  }, {
    tiruan: {
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
      'DummyAkunHint$': 'export default function DummyAkunHint() { return null; }',
    },
  });
  const halaman = { ...m, kiriman: [], peran: 'admin sekolah' };
  const adaptor = async (config) => {
    halaman.kiriman.push({
      url: config.url,
      badan: config.data ? JSON.parse(config.data) : null,
      perangkat: config.headers['x-device-id'] ?? null,
    });
    const data = config.url === '/api/v1/login'
      ? { accessToken: jwt({ userId: 1, name: 'Akun', role: halaman.peran }) }
      : { accessToken: jwt({ userId: 1, sumber: 'mobile' }) };
    return { status: 200, statusText: 'OK', headers: {}, config, data };
  };
  halaman.http.default.defaults.adapter = adaptor;
  halaman.mobile.default.defaults.adapter = adaptor;
  // Sama dengan index.jsx.
  halaman.wali.pasangSesiWali(halaman.toko.store);
  return halaman;
}

/** Membuka form masuk (satu pemasangan komponen), mengisinya, lalu mengirim. */
const masukLewatFormulir = async (halaman, t) => {
  globalThis.__uji = {
    dispatch: (a) => halaman.toko.store.dispatch(a),
    navigate: () => {},
    queryClient: new QueryClient(),
    location: { pathname: '/login', search: '' },
    state: halaman.toko.store.getState(),
  };
  const r = renderDangkal(halaman.masuk.default, {});
  const isian = (id) => cariSemua(r.render(), (el) => el.props.id === id)[0];
  isian('email').props.onChange({ target: { value: 'a@sekolah.sch.id' } });
  isian('password').props.onChange({ target: { value: 'rahasia123' } });
  // Pewaktu pengalihan sesudah berhasil tidak diperlukan di sini.
  t.mock.method(globalThis, 'setTimeout', () => 0);
  await cariSemua(r.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
  // Login pemantauan tidak ditunggu formulir; beri giliran sampai permintaannya terkirim dan dijawab.
  for (let i = 0; i < 20; i += 1) await giliranBerikut();
  t.mock.restoreAll();
  return halaman.kiriman.filter((k) => k.url === '/api/v1/login').at(-1);
};

describe('getter localStorage yang melempar', () => {
  it('kontrol: sekadar membaca window.localStorage sudah melempar', () => {
    assert.throws(() => window.localStorage, { name: 'SecurityError' });
    assert.throws(() => globalThis.localStorage, { name: 'SecurityError' });
  });

  it('halaman masuk dapat dirender', async () => {
    const halaman = await muatHalaman();
    globalThis.__uji = { location: { pathname: '/login', search: '' }, queryClient: new QueryClient(), state: halaman.toko.store.getState() };
    const pohon = renderDangkal(halaman.masuk.default, {}).render();
    assert.equal(cariSemua(pohon, (el) => el.props.component === 'form').length, 1);
  });

  it('login mengirim satu deviceId yang sama selama halaman dimuat, juga sesudah form dipasang ulang', async (t) => {
    const halaman = await muatHalaman();
    const pertama = await masukLewatFormulir(halaman, t);
    const kedua = await masukLewatFormulir(halaman, t);
    assert.match(pertama.badan.deviceId, /^web-/);
    assert.ok(pertama.badan.deviceId.length <= 128);
    assert.equal(kedua.badan.deviceId, pertama.badan.deviceId);
    assert.equal(halaman.toko.store.getState().user.role, 'admin sekolah', 'sesi tetap terbentuk di memori');

    const muatanLain = await muatHalaman();
    assert.notEqual((await masukLewatFormulir(muatanLain, t)).badan.deviceId, pertama.badan.deviceId);
  });

  it('wali: login pemantauan memakai id sendiri yang tetap, juga saat keluar', async (t) => {
    const halaman = await muatHalaman();
    halaman.peran = 'wali siswa';
    const web = await masukLewatFormulir(halaman, t);
    const mobile = halaman.kiriman.find((k) => k.url === '/api/v1/mobile/auth/login');
    assert.ok(mobile, 'login pemantauan terkirim');
    assert.match(mobile.badan.deviceId, /^web-/);
    assert.notEqual(mobile.badan.deviceId, web.badan.deviceId, 'login mobile tidak boleh mencabut sesi web');
    await halaman.mobile.keluarMobile();
    assert.equal(halaman.kiriman.at(-1).url, '/api/v1/mobile/auth/logout');
    assert.equal(halaman.kiriman.at(-1).perangkat, mobile.badan.deviceId);
  });

  it('pembersih sisa pembekalan (dijalankan Router saat dimuat di produksi) tidak melempar', async () => {
    const halaman = await muatHalaman();
    assert.equal(halaman.pembekalan.bersihkanSisaPembekalan(), false);
  });
});

describe('penyimpanan yang tidak bisa dipakai dengan cara lain', () => {
  it('penyimpanan null atau yang menolak menulis: id tetap sama, tidak acak per panggilan', async () => {
    const { perangkat } = await muatHalaman();
    const menolakTulis = { getItem: () => null, setItem: () => { throw new Error('kuota'); } };
    [null, menolakTulis].forEach((penyimpanan) => {
      assert.equal(perangkat.ambilDeviceId(penyimpanan), perangkat.ambilDeviceId(penyimpanan));
    });
  });
});
