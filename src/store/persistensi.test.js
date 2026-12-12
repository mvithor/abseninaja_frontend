// Daftar izin persistensi (SES-W butir 2): `pendaftaran` tidak pernah ditulis, `user` hanya bidang sesi, penyimpanan lama
// dimigrasi, irisan privat dikosongkan saat sesi berakhir, dan jawaban thunk dari sesi lama diabaikan.
// Redux Persist, reducer, dan thunk NYATA; penyimpanan dan klien HTTP tiruan.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { muatModulUji } from '../utils/ujiKomponen.js';

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (klaim) => `${b64({ alg: 'none' })}.${b64({ ...klaim, exp: Math.floor(Date.now() / 1000) + 3600 })}.x`;
const jeda = (ms = 8) => new Promise((r) => { setTimeout(r, ms); });

const AKUN = (userId, extra = {}) => ({
  name: `Pengguna ${userId}`, role: 'super admin', userId, deviceId: `perangkat-${userId}`,
  accessToken: token({ userId, role: 'super admin', email: `u${userId}@abseninaja.test`, timezone_sekolah: 'Asia/Jayapura' }),
  ...extra,
});
const BARIS = [{ id: 1, nama: 'Pendaftar Rahasia', alamat: 'Jalan Pribadi 5', StatusPendaftaran: { status_pendaftaran: 'baru' } }];

let m;
let jawab;
before(async () => {
  m = await muatModulUji({
    persistensi: 'src/store/persistensi.js',
    user: 'src/store/apps/user/userSlice.js',
    pendaftaran: 'src/store/apps/pendaftaran-sekolah/pendaftaranSekolahSlice.jsx',
    thunk: 'src/store/apps/pendaftaran-sekolah/pendaftaranThunks.jsx',
    customizer: 'src/store/customizer/CustomizerSlice.js',
    sidebar: 'src/store/apps/sidebar/sidebarSlice.js',
    cache: 'src/utils/cacheSesi.js',
    persist: 'redux-persist',
    rtk: '@reduxjs/toolkit',
    redux: 'redux',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: (...a) => globalThis.__jawabHttp(...a) };',
    },
  });
});

/** Penyimpanan tiruan sinkron bergaya localStorage dan mesin Redux Persist di atasnya. */
const buatPenyimpanan = (awal = {}) => {
  const isi = new Map(Object.entries(awal));
  const tulisan = [];
  return {
    isi,
    tulisan,
    sinkron: { getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => { isi.set(k, v); tulisan.push(k); }, removeItem: (k) => isi.delete(k) },
    mesin: {
      getItem: async (k) => isi.get(k) ?? null,
      setItem: async (k, v) => { isi.set(k, v); tulisan.push(k); },
      removeItem: async (k) => { isi.delete(k); },
    },
  };
};

async function buatStore(penyimpanan) {
  const akar = m.redux.combineReducers({
    user: m.user.default, customizer: m.customizer.default, sidebar: m.sidebar.default, pendaftaran: m.pendaftaran.default,
  });
  const store = m.rtk.configureStore({
    reducer: m.persist.persistReducer({ ...m.persistensi.buatKonfigPersist(penyimpanan.mesin), timeout: 0 }, akar),
    middleware: (gdm) => gdm({ serializableCheck: false, immutableCheck: false }),
  });
  const persistor = m.persist.persistStore(store);
  await new Promise((resolve) => {
    if (persistor.getState().bootstrapped) resolve();
    else persistor.subscribe(() => { if (persistor.getState().bootstrapped) resolve(); });
  });
  await persistor.flush();
  return { store, persistor };
}

const tersimpan = (penyimpanan) => {
  const akar = JSON.parse(penyimpanan.isi.get('persist:root'));
  return Object.fromEntries(Object.entries(akar).map(([k, v]) => [k, JSON.parse(v)]));
};

/** Isi `persist:root` seperti yang ditulis versi lama: semua irisan, termasuk pendaftaran, dan user utuh. */
const isiLama = (akun = AKUN(1)) => ({
  'persist:root': JSON.stringify({
    user: JSON.stringify({
      name: akun.name, role: akun.role, email: 'u1@abseninaja.test', userId: akun.userId, accessToken: akun.accessToken, isLoggedIn: true,
      deviceId: akun.deviceId, isKepalaJurusan: false, isGuruMapel: false, personas: [], daftarPersona: [], sekolahNama: null,
      bentukPendidikan: null, fiturAktif: [], timezone_sekolah: 'Asia/Jayapura',
    }),
    customizer: JSON.stringify({ activeTheme: 'GREEN_THEME' }),
    sidebar: JSON.stringify({ isOpen: false, activeItem: null }),
    pendaftaran: JSON.stringify({ pendaftaranSekolah: BARIS, currentFilter: 'all', pendaftaranSearch: 'rahasia' }),
    _persist: JSON.stringify({ version: -1, rehydrated: true }),
  }),
});

describe('daftar izin persistensi', () => {
  it('pendaftaran tidak ditulis, dan user hanya berisi bidang sesi (tanpa email dan zona)', async () => {
    const p = buatPenyimpanan();
    const { store, persistor } = await buatStore(p);
    store.dispatch(m.user.setUser(AKUN(1)));
    store.dispatch(m.pendaftaran.getPendaftaranSekolah(BARIS));
    store.dispatch(m.pendaftaran.searchPendaftaranSekolah('rahasia'));
    await persistor.flush();
    await jeda();
    const isi = tersimpan(p);
    assert.deepEqual(Object.keys(isi).sort(), ['_persist', 'customizer', 'sidebar', 'user']);
    assert.deepEqual(Object.keys(isi.user).sort(), [...m.persistensi.BIDANG_USER_DISIMPAN].sort());
    assert.equal('email' in isi.user, false);
    assert.equal('timezone_sekolah' in isi.user, false);
    assert.doesNotMatch(p.isi.get('persist:root'), /Pendaftar Rahasia|Jalan Pribadi|rahasia/);
    assert.equal(isi.user.accessToken, store.getState().user.accessToken);
  });

  it('muat ulang: sesi pulih utuh, email dan zona dibaca dari token, pendaftaran kosong', async () => {
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    const akun = AKUN(1, { daftarPersona: [{ kode: 'super_admin' }].slice(0, 0), sekolahNama: 'Sekolah Satu' });
    a.store.dispatch(m.user.setUser(akun));
    await a.persistor.flush();
    await jeda();
    const b = await buatStore(p);
    const user = b.store.getState().user;
    assert.equal(user.accessToken, akun.accessToken);
    assert.equal(user.userId, 1);
    assert.equal(user.role, 'super admin');
    assert.equal(user.isLoggedIn, true);
    assert.equal(user.deviceId, 'perangkat-1');
    assert.equal(user.sekolahNama, 'Sekolah Satu');
    assert.equal(user.email, 'u1@abseninaja.test');
    assert.equal(user.timezone_sekolah, 'Asia/Jayapura');
    assert.deepEqual(b.store.getState().pendaftaran.pendaftaranSekolah, []);
  });

  it('token tanpa klaim email dan zona: nilai bawaan, tidak merusak rehidrasi', async () => {
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    a.store.dispatch(m.user.setUser({ ...AKUN(3), accessToken: token({ userId: 3, role: 'super admin' }) }));
    await a.persistor.flush();
    await jeda();
    const b = await buatStore(p);
    assert.equal(b.store.getState().user.email, '');
    assert.equal(b.store.getState().user.timezone_sekolah, 'Asia/Jakarta');
    assert.equal(b.store.getState().user.userId, 3);
  });
});

describe('migrasi penyimpanan lama', () => {
  it('irisan pendaftaran dari penyimpanan lama tidak dimuat ke state, dan sesi tetap pulih', async () => {
    const akun = AKUN(1);
    const p = buatPenyimpanan(isiLama(akun));
    const { store, persistor } = await buatStore(p);
    assert.deepEqual(store.getState().pendaftaran.pendaftaranSekolah, []);
    assert.equal(store.getState().pendaftaran.pendaftaranSearch, '');
    assert.equal(store.getState().user.accessToken, akun.accessToken, 'login tidak rusak');
    assert.equal(store.getState().user.isLoggedIn, true);
    assert.equal(store.getState().customizer.activeTheme, 'GREEN_THEME', 'preferensi tampilan ikut pulih');
    await persistor.flush();
    await jeda();
    assert.equal('pendaftaran' in tersimpan(p), false, 'penulisan pertama menimpa isi lama');
  });

  it('hapusIrisanTakDisimpan menghapus irisan lama dari penyimpanan segera, tanpa menyentuh sesi', () => {
    const akun = AKUN(1);
    const p = buatPenyimpanan(isiLama(akun));
    assert.equal(m.persistensi.hapusIrisanTakDisimpan(p.sinkron), true);
    const isi = tersimpan(p);
    assert.equal('pendaftaran' in isi, false);
    assert.doesNotMatch(p.isi.get('persist:root'), /Pendaftar Rahasia/);
    assert.equal(isi.user.accessToken, akun.accessToken, 'sesi utuh');
    assert.equal(m.persistensi.hapusIrisanTakDisimpan(p.sinkron), false, 'kali kedua tidak ada yang dihapus');
  });

  it('hapusIrisanTakDisimpan tahan terhadap penyimpanan kosong, rusak, atau tidak ada', () => {
    assert.equal(m.persistensi.hapusIrisanTakDisimpan(null), false);
    assert.equal(m.persistensi.hapusIrisanTakDisimpan(buatPenyimpanan().sinkron), false);
    assert.equal(m.persistensi.hapusIrisanTakDisimpan(buatPenyimpanan({ 'persist:root': '{rusak' }).sinkron), false);
    assert.equal(m.persistensi.hapusIrisanTakDisimpan(buatPenyimpanan({ 'persist:root': '"teks"' }).sinkron), false);
    assert.equal(m.persistensi.hapusIrisanTakDisimpan({ getItem: () => { throw new Error('diblokir'); } }), false);
  });
});

describe('irisan privat dikosongkan saat sesi berakhir', () => {
  it('clearUser (keluar, keluar paksa, kedaluwarsa, penguncian sesi) mengosongkan pendaftaran', async () => {
    const { store } = await buatStore(buatPenyimpanan());
    store.dispatch(m.user.setUser(AKUN(1)));
    store.dispatch(m.pendaftaran.getPendaftaranSekolah(BARIS));
    store.dispatch(m.pendaftaran.searchPendaftaranSekolah('rahasia'));
    store.dispatch(m.pendaftaran.setVisibilityFilter('baru'));
    assert.equal(store.getState().pendaftaran.pendaftaranSekolah.length, 1);
    store.dispatch(m.user.clearUser());
    assert.deepEqual(store.getState().pendaftaran, { pendaftaranSekolah: [], currentFilter: 'all', pendaftaranSearch: '', pemilikId: null });
  });
});

describe('pemilik irisan privat berubah lewat setUser (ganti akun langsung)', () => {
  const isi = async () => {
    const { store } = await buatStore(buatPenyimpanan());
    store.dispatch(m.user.setUser(AKUN(1)));
    store.dispatch(m.pendaftaran.getPendaftaranSekolah(BARIS));
    store.dispatch(m.pendaftaran.searchPendaftaranSekolah('rahasia'));
    store.dispatch(m.pendaftaran.setVisibilityFilter('baru'));
    return store;
  };

  it('akun lain masuk tanpa keluar: baris dan filter akun lama langsung kosong, dan GET yang gagal tidak mengembalikannya', async () => {
    const store = await isi();
    assert.equal(store.getState().pendaftaran.pendaftaranSekolah.length, 1);
    store.dispatch(m.user.setUser(AKUN(2)));
    assert.deepEqual(store.getState().pendaftaran, { pendaftaranSekolah: [], currentFilter: 'all', pendaftaranSearch: '', pemilikId: 2 });
    globalThis.__jawabHttp = async () => { throw Object.assign(new Error('Request failed'), { response: { status: 500 } }); };
    await store.dispatch(m.thunk.fetchAllPendaftaranSekolah());
    assert.deepEqual(store.getState().pendaftaran.pendaftaranSekolah, []);
  });

  it('akun yang sama dengan token baru, atau token kedaluwarsa yang ditolak setUser: baris tidak disentuh', async () => {
    const store = await isi();
    store.dispatch(m.user.setUser({ ...AKUN(1), accessToken: token({ userId: 1, role: 'super admin', baru: true }) }));
    assert.equal(store.getState().pendaftaran.pendaftaranSekolah.length, 1);
    const kedaluwarsa = `${b64({ alg: 'none' })}.${b64({ userId: 2, exp: 100 })}.x`;
    store.dispatch(m.user.setUser({ ...AKUN(2), accessToken: kedaluwarsa }));
    assert.equal(store.getState().user.userId, 1, 'setUser menolak token kedaluwarsa');
    assert.equal(store.getState().pendaftaran.pendaftaranSekolah.length, 1);
  });
});

describe('jawaban thunk dari sesi lama', () => {
  beforeEach(() => { jawab = null; });
  const pasang = async () => {
    const p = buatPenyimpanan();
    const t = await buatStore(p);
    globalThis.__jawabHttp = (...a) => jawab(...a);
    // Pembersih sesi aplikasi: menaikkan generasi saat sesi berakhir atau berganti.
    t.lepas = m.cache.pasangPembersihCacheSesi({ store: t.store, queryClient: { clear: () => {} } });
    return t;
  };

  it('jawaban normal mengisi state', async () => {
    const t = await pasang();
    t.store.dispatch(m.user.setUser(AKUN(1)));
    jawab = async () => ({ data: BARIS });
    await t.store.dispatch(m.thunk.fetchAllPendaftaranSekolah());
    assert.equal(t.store.getState().pendaftaran.pendaftaranSekolah.length, 1);
    t.lepas();
  });

  it('logout sebelum jawaban datang: state tetap kosong', async () => {
    const t = await pasang();
    t.store.dispatch(m.user.setUser(AKUN(1)));
    let lepas;
    jawab = () => new Promise((r) => { lepas = () => r({ data: BARIS }); });
    const proses = t.store.dispatch(m.thunk.fetchAllPendaftaranSekolah());
    t.store.dispatch(m.user.clearUser());
    lepas();
    await proses;
    assert.deepEqual(t.store.getState().pendaftaran.pendaftaranSekolah, []);
    t.lepas();
  });

  it('ganti akun sebelum jawaban datang: state akun baru tidak diisi data akun lama', async () => {
    const t = await pasang();
    t.store.dispatch(m.user.setUser(AKUN(1)));
    let lepas;
    jawab = () => new Promise((r) => { lepas = () => r({ data: BARIS }); });
    const proses = t.store.dispatch(m.thunk.fetchAllPendaftaranSekolah());
    t.store.dispatch(m.user.setUser(AKUN(2)));
    lepas();
    await proses;
    assert.deepEqual(t.store.getState().pendaftaran.pendaftaranSekolah, []);
    t.lepas();
  });

  it('token berganti pada akun yang sama (tanpa pembersih sesi): jawaban lama tetap diabaikan', async () => {
    const t = await pasang();
    t.lepas();
    t.store.dispatch(m.user.setUser(AKUN(1)));
    let lepas;
    jawab = () => new Promise((r) => { lepas = () => r({ data: BARIS }); });
    const proses = t.store.dispatch(m.thunk.fetchAllPendaftaranSekolah());
    t.store.dispatch(m.user.setUser({ ...AKUN(1), accessToken: token({ userId: 1, role: 'super admin', baru: true }) }));
    lepas();
    await proses;
    assert.deepEqual(t.store.getState().pendaftaran.pendaftaranSekolah, []);
  });

  it('GET gagal tidak melempar dan tidak mengubah state; pencatatan hanya status dan kode', async () => {
    const t = await pasang();
    t.store.dispatch(m.user.setUser(AKUN(1)));
    jawab = async () => { throw Object.assign(new Error('Request failed'), { code: 'ERR_BAD_RESPONSE', response: { status: 500, data: BARIS }, config: { headers: { Authorization: 'Bearer rahasia' } } }); };
    await t.store.dispatch(m.thunk.fetchAllPendaftaranSekolah());
    assert.deepEqual(t.store.getState().pendaftaran.pendaftaranSekolah, []);
    const sumber = readFileSync(new URL('./apps/pendaftaran-sekolah/pendaftaranThunks.jsx', import.meta.url), 'utf8');
    assert.doesNotMatch(sumber, /console\./, 'tanpa console langsung');
    assert.match(sumber, /logDev\.error\([^)]*\{ status: error\?\.response\?\.status \?\? null, kode: error\?\.code \?\? null \}\)/);
    assert.doesNotMatch(sumber, /logDev\.error\([^)]*,\s*error\s*\)/, 'objek galat utuh tidak dicatat');
    t.lepas();
  });
});

describe('penyimpanan aplikasi memakai daftar izin', () => {
  it('Store.js memakai buatKonfigPersist dan membersihkan sisa penyimpanan lama saat dimuat', () => {
    const sumber = readFileSync(new URL('./Store.js', import.meta.url), 'utf8');
    assert.match(sumber, /persistReducer\(\s*buatKonfigPersist\(buatPenyimpananBerpemilik\(penyimpananSinkron, kepemilikanSesi\)\),\s*rootReducer,?\s*\)/);
    assert.match(sumber, /hubungkanKeStore\(kepemilikanSesi, store\)/);
    assert.doesNotMatch(sumber, /redux-persist\/lib\/storage/, 'tidak ada penyimpanan polos tanpa pemeriksaan kepemilikan');
    assert.match(sumber, /hapusIrisanTakDisimpan\(/);
    assert.doesNotMatch(sumber, /blacklist/);
  });

  it('irisan yang diizinkan hanya user, customizer, dan sidebar; versi 1', () => {
    assert.deepEqual([...m.persistensi.IRISAN_DISIMPAN], ['user', 'customizer', 'sidebar']);
    assert.equal(m.persistensi.VERSI_PERSIST, 1);
    const konfig = m.persistensi.buatKonfigPersist({});
    assert.deepEqual(konfig.whitelist, ['user', 'customizer', 'sidebar']);
    assert.equal(konfig.version, 1);
  });
});
