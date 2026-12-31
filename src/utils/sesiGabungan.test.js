// Gabungan perlindungan sesi lintas tab (SES-W) dengan portal orang tua dan login terpadu: sesi web dan sesi API mobile wali
// sama-sama ada di `localStorage` yang dipakai bersama semua tab. Setiap "tab" di sini adalah bundel tersendiri dengan Store,
// adaptor penyimpanan, axiosInstance, klien mobile, useLogout, dan AuthLogin NYATA; hanya jaringan dan penyimpanan yang tiruan.
import { Buffer } from 'node:buffer';
import { setImmediate as giliranBerikut, setTimeout as tidur } from 'node:timers/promises';
import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from './ujiKomponen.js';

const KUNCI_SESI = 'persist:root';
const KUNCI_MOBILE = 'abseninaja_wali_mobile';
const KUNCI_PERANGKAT_MOBILE = 'abseninaja_device_id_mobile';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (klaim) => `${b64({ alg: 'none' })}.${b64({ exp: 4102444800, ...klaim })}.x`;
const wali = (userId) => ({
  name: `Wali ${userId}`, role: 'wali siswa', userId, deviceId: `web-${userId}`,
  accessToken: jwt({ userId, name: `Wali ${userId}`, role: 'wali siswa' }),
});
const tokenMobile = (userId) => jwt({ userId, sumber: 'mobile' });

// Satu penyimpanan untuk semua tab. `rusak` membuat setiap akses melempar.
const isi = new Map();
let rusak = false;
const jaga = () => { if (rusak) throw Object.assign(new Error('The operation is insecure.'), { name: 'SecurityError' }); };
const penyimpanan = {
  getItem: (k) => { jaga(); return isi.get(k) ?? null; },
  setItem: (k, v) => { jaga(); isi.set(k, String(v)); },
  removeItem: (k) => { jaga(); isi.delete(k); },
  clear: () => { jaga(); isi.clear(); },
};

let pendengarStorage = [];
let muatUlang = 0;
const asli = {};

before(() => {
  ['localStorage', 'sessionStorage', 'window'].forEach((nama) => { asli[nama] = Object.getOwnPropertyDescriptor(globalThis, nama); });
  const pasang = (nama, value) => Object.defineProperty(globalThis, nama, { configurable: true, writable: true, value });
  pasang('localStorage', penyimpanan);
  pasang('sessionStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} });
  pasang('window', {
    location: { pathname: '/dashboard/wali', href: '', reload: () => { muatUlang += 1; } },
    addEventListener: (jenis, fn) => { if (jenis === 'storage') pendengarStorage.push(fn); },
  });
});

after(() => {
  Object.entries(asli).forEach(([nama, deskriptor]) => {
    if (deskriptor) Object.defineProperty(globalThis, nama, deskriptor);
    else delete globalThis[nama];
  });
});

beforeEach(() => {
  isi.clear();
  rusak = false;
  pendengarStorage = [];
  muatUlang = 0;
  globalThis.window.location.pathname = '/dashboard/wali';
  globalThis.window.location.href = '';
});

const giliran = async (n = 20) => { for (let i = 0; i < n; i += 1) await giliranBerikut(); };

/** Peristiwa `storage` yang di peramban diterima tab LAIN; di sini semua pendengar membaca ulang isi terkini. */
const siarkan = (key) => pendengarStorage.forEach((fn) => fn({ key }));

const tunda = () => {
  let lepas;
  const janji = new Promise((resolve) => { lepas = resolve; });
  return { janji, lepas };
};

/** Membuka satu tab: bundel baru yang merehidrasi dari penyimpanan bersama. */
async function bukaTab() {
  const m = await muatModulUji({
    toko: 'src/store/Store.js',
    aksi: 'src/store/apps/user/userSlice.js',
    keluar: 'src/hooks/useLogout.js',
    http: 'src/utils/axiosInstance.js',
    mobile: 'src/components/wali-mobile/apiMobile.js',
    sesiMobile: 'src/components/wali-mobile/sesiMobile.js',
    masuk: 'src/views/authentication/authForms/AuthLogin.jsx',
    wali: 'src/apps/wali/pasangSesiWali.js',
  }, {
    tiruan: {
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
      'DummyAkunHint$': 'export default function DummyAkunHint() { return null; }',
    },
  });
  const tab = { ...m, kiriman: [], navigasi: [], jawab: async () => ({}), queryClient: new QueryClient() };
  const adaptor = async (config) => {
    tab.kiriman.push({
      metode: config.method, url: config.url,
      auth: config.headers.Authorization ?? null, perangkat: config.headers['x-device-id'] ?? null,
    });
    const hasil = await tab.jawab(config);
    if (hasil?.status >= 400) throw Object.assign(new Error(String(hasil.status)), { config, response: hasil });
    return { status: 200, statusText: 'OK', headers: {}, data: {}, config, ...hasil };
  };
  tab.http.default.defaults.adapter = adaptor;
  tab.mobile.default.defaults.adapter = adaptor;
  tab.sesi = () => tab.toko.store.getState().user;
  // Sama dengan index.jsx: sesi pemantauan terikat pada akun web tab ini.
  tab.wali.pasangSesiWali(tab.toko.store);
  for (let i = 0; i < 100 && !tab.toko.store.getState()._persist?.rehydrated; i += 1) await tidur(1);
  assert.equal(tab.toko.store.getState()._persist?.rehydrated, true, 'tab selesai merehidrasi');
  return tab;
}

const simpan = async (tab) => {
  await tab.toko.persistor.flush();
  await giliran();
};

/** Wali masuk di `tab`: sesi web tersimpan dan sesi pemantauan aktif. */
const masukWali = async (tab, userId) => {
  tab.toko.store.dispatch(tab.aksi.setUser(wali(userId)));
  await simpan(tab);
  tab.sesiMobile.simpanSesiMobile({ accessToken: tokenMobile(userId), email: `w${userId}@sekolah.sch.id`, userId });
  siarkan(KUNCI_MOBILE);
  assert.match(isi.get(KUNCI_SESI), new RegExp(wali(userId).accessToken.split('.')[1]), 'sesi web tertulis');
};

const pakai = (tab) => {
  globalThis.__uji = {
    state: tab.toko.store.getState(),
    dispatch: (a) => tab.toko.store.dispatch(a),
    navigate: (...a) => tab.navigasi.push(a),
    queryClient: tab.queryClient,
    location: { pathname: '/login', search: '' },
  };
};

const tombolKeluar = (tab) => {
  pakai(tab);
  let keluar;
  renderDangkal(() => { keluar = tab.keluar.default(); return null; });
  return keluar;
};

const cabutanMobile = (tab) => tab.kiriman.filter((k) => k.url === '/api/v1/mobile/auth/logout');

describe('logout wali', () => {
  it('mencabut sesi mobile dengan token dan id perangkat yang dibaca sebelum penyimpanan dibersihkan, tanpa ditunggu', async () => {
    const tab = await bukaTab();
    await masukWali(tab, 1);
    penyimpanan.setItem(KUNCI_PERANGKAT_MOBILE, 'hp-wali-1');
    const server = tunda();
    tab.jawab = async (config) => (config.url === '/api/v1/mobile/auth/logout' ? server.janji : {});

    const selesai = tombolKeluar(tab)();
    await giliran();
    assert.deepEqual(tab.navigasi, [['/login', { replace: true }]], 'keluar tidak menunggu server');
    assert.equal(isi.has(KUNCI_MOBILE), false);
    assert.equal(tab.sesiMobile.ambilSesiMobile(), null, 'memori sesi mobile ikut kosong');
    assert.deepEqual(cabutanMobile(tab), [{
      metode: 'delete', url: '/api/v1/mobile/auth/logout', auth: `Bearer ${tokenMobile(1)}`, perangkat: 'hp-wali-1',
    }]);
    server.lepas({});
    await selesai;
  });

  it('pencabutan yang baru selesai sesudah wali lain masuk tidak membuang sesi pemantauan yang baru', async () => {
    const tab = await bukaTab();
    await masukWali(tab, 1);
    const server = tunda();
    tab.jawab = async (config) => (config.url === '/api/v1/mobile/auth/logout' ? server.janji : {});

    const selesai = tombolKeluar(tab)();
    await giliran();
    await masukWali(tab, 2);
    server.lepas({});
    await selesai;
    assert.equal(tab.sesiMobile.ambilSesiMobile()?.accessToken, tokenMobile(2));
    assert.equal(JSON.parse(isi.get(KUNCI_MOBILE)).accessToken, tokenMobile(2));
  });

  it('penyimpanan yang melempar: keluar tetap selesai dan pencabutan mobile tetap terkirim', async () => {
    const tab = await bukaTab();
    await masukWali(tab, 1);
    rusak = true;
    await tombolKeluar(tab)();
    assert.equal(tab.sesi().accessToken, null);
    assert.deepEqual(tab.navigasi, [['/login', { replace: true }]]);
    assert.equal(cabutanMobile(tab)[0]?.auth, `Bearer ${tokenMobile(1)}`);
  });
});

describe('tab yang bukan pemilik sesi', () => {
  const duaTab = async () => {
    const lama = await bukaTab();
    await masukWali(lama, 1);
    const baru = await bukaTab();
    await masukWali(baru, 2);
    return { lama, baru, tersimpan: new Map(isi) };
  };

  it('forceLogout: sesi web dan sesi pemantauan milik tab lain utuh; tab cukup dimuat ulang', async () => {
    const { lama, tersimpan } = await duaTab();
    lama.http.forceLogout();
    await simpan(lama);
    assert.equal(isi.get(KUNCI_SESI), tersimpan.get(KUNCI_SESI));
    assert.equal(isi.get(KUNCI_MOBILE), tersimpan.get(KUNCI_MOBILE));
    assert.equal(muatUlang, 1);
    assert.equal(globalThis.window.location.href, '', 'tidak diarahkan ke ?expired');
  });

  it('logout dari tab usang: sesi tab lain tidak dicabut dan tidak dihapus', async () => {
    const { lama, tersimpan } = await duaTab();
    await tombolKeluar(lama)();
    await simpan(lama);
    assert.equal(isi.get(KUNCI_SESI), tersimpan.get(KUNCI_SESI));
    assert.equal(isi.get(KUNCI_MOBILE), tersimpan.get(KUNCI_MOBILE));
    assert.deepEqual(cabutanMobile(lama), [], 'token mobile wali lain tidak dikirim untuk dicabut');
  });

  it('jawaban 401 untuk token mobile lama tidak membuang sesi pemantauan tab lain', async () => {
    const lama = await bukaTab();
    await masukWali(lama, 1);
    const server = tunda();
    lama.jawab = async (config) => (config.url.startsWith('/api/v1/mobile/wali-siswa') ? server.janji : {});
    const permintaan = lama.mobile.default.get('/api/v1/mobile/wali-siswa/anak');
    permintaan.catch(() => {});
    await giliran();
    assert.equal(lama.kiriman.at(-1).auth, `Bearer ${tokenMobile(1)}`);

    const baru = await bukaTab();
    await masukWali(baru, 2);
    const tersimpan = new Map(isi);
    server.lepas({ status: 401, data: {} });
    await assert.rejects(permintaan);
    await giliran();
    assert.equal(isi.get(KUNCI_MOBILE), tersimpan.get(KUNCI_MOBILE));
    assert.equal(isi.get(KUNCI_SESI), tersimpan.get(KUNCI_SESI));
    assert.equal(globalThis.window.location.href, '');
  });

  it('kontrol: 401 untuk token mobile yang berlaku tetap mengakhiri sesi pemantauan dan sesi web tab pemiliknya', async () => {
    const tab = await bukaTab();
    await masukWali(tab, 1);
    tab.jawab = async () => ({ status: 401, data: {} });
    await assert.rejects(tab.mobile.default.get('/api/v1/mobile/wali-siswa/anak'));
    await giliran();
    assert.equal(isi.has(KUNCI_MOBILE), false);
    assert.equal(tab.sesi().accessToken, null);
    assert.equal(globalThis.window.location.href, '/login?expired=true');
  });
});

describe('login terpadu lalu tab kedua', () => {
  const masukLewatFormulir = async (tab) => {
    pakai(tab);
    const r = renderDangkal(tab.masuk.default, {});
    const isian = (id) => cariSemua(r.render(), (el) => el.props.id === id)[0];
    isian('email').props.onChange({ target: { value: 'wali@sekolah.sch.id' } });
    isian('password').props.onChange({ target: { value: 'rahasia123' } });
    await cariSemua(r.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
  };

  it('wali: sesi web membawa data sekolah, sesi pemantauan aktif, dan tab kedua tidak menghilangkan keduanya', async (t) => {
    const tab = await bukaTab();
    const akun = wali(1);
    tab.jawab = async (config) => (config.url === '/api/v1/login'
      ? { data: { accessToken: akun.accessToken, sekolahNama: 'SD Contoh', bentukPendidikan: 'SD', fiturAktif: [] } }
      : { data: { accessToken: tokenMobile(1), sekolahTimezone: 'Asia/Makassar' } });
    t.mock.method(globalThis, 'setTimeout', () => 0);
    await masukLewatFormulir(tab);
    // Login pemantauan tidak ditunggu formulir.
    await giliran();
    t.mock.restoreAll();
    await simpan(tab);

    assert.deepEqual(tab.kiriman.map((k) => k.url), ['/api/v1/login', '/api/v1/mobile/auth/login']);
    assert.equal(tab.sesi().sekolahNama, 'SD Contoh');
    assert.equal(tab.sesi().bentukPendidikan, 'SD');
    assert.equal(tab.sesi().fiturAktifDiketahui, true, 'larik kosong dari server tetap "diketahui"');
    assert.equal(tab.sesiMobile.ambilSesiMobile().accessToken, tokenMobile(1));

    const tersimpan = new Map(isi);
    const kedua = await bukaTab();
    await simpan(kedua);
    assert.equal(kedua.sesi().accessToken, akun.accessToken);
    assert.equal(isi.get(KUNCI_SESI), tersimpan.get(KUNCI_SESI));
    assert.equal(isi.get(KUNCI_MOBILE), tersimpan.get(KUNCI_MOBILE));
    assert.equal(tab.sesi().accessToken, akun.accessToken);
  });
});
