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
  const store = m.rtk.configureStore({
    reducer: m.persistensi.buatReducerAkar(
      { user: m.user.default, customizer: m.customizer.default, sidebar: m.sidebar.default, pendaftaran: m.pendaftaran.default },
      { penyimpananSesi: penyimpanan.mesin, penyimpananPreferensi: penyimpanan.mesin, opsiTambahan: { timeout: 0 } },
    ),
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

/** Isi satu kunci penyimpanan sebagai objek: tiap bidang di-parse dari teks JSON-nya. */
const tersimpan = (penyimpanan, kunci) => {
  const akar = JSON.parse(penyimpanan.isi.get(kunci));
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

describe('daftar izin persistensi: dua kunci', () => {
  it('sesi di kunci sendiri (hanya bidang izin), preferensi di persist:root tanpa user dan pendaftaran', async () => {
    const p = buatPenyimpanan();
    const { store, persistor } = await buatStore(p);
    store.dispatch(m.user.setUser(AKUN(1)));
    store.dispatch(m.pendaftaran.getPendaftaranSekolah(BARIS));
    store.dispatch(m.pendaftaran.searchPendaftaranSekolah('rahasia'));
    store.dispatch(m.customizer.setTheme('GREEN_THEME'));
    await persistor.flush();
    await jeda();
    const sesi = tersimpan(p, 'persist:sesi');
    assert.deepEqual(Object.keys(sesi).sort(), [...m.persistensi.BIDANG_USER_DISIMPAN, '_persist'].sort());
    assert.equal('email' in sesi, false);
    assert.equal('timezone_sekolah' in sesi, false);
    assert.equal(sesi.accessToken, store.getState().user.accessToken);
    const preferensi = tersimpan(p, 'persist:root');
    assert.deepEqual(Object.keys(preferensi).sort(), ['_persist', 'customizer', 'sidebar']);
    assert.equal(preferensi.customizer.activeTheme, 'GREEN_THEME');
    assert.doesNotMatch(p.isi.get('persist:root'), /accessToken|Pendaftar Rahasia|Jalan Pribadi|rahasia/);
    assert.doesNotMatch(p.isi.get('persist:sesi'), /Pendaftar Rahasia|Jalan Pribadi|rahasia|GREEN_THEME/);
  });

  it('perubahan preferensi hanya menulis persist:root, tidak pernah persist:sesi', async () => {
    const p = buatPenyimpanan();
    const { store, persistor } = await buatStore(p);
    store.dispatch(m.user.setUser(AKUN(1)));
    await persistor.flush();
    await jeda();
    const sebelum = p.tulisan.length;
    const sesiSebelum = p.isi.get('persist:sesi');
    store.dispatch(m.customizer.setTheme('RED_THEME'));
    store.dispatch(m.sidebar.toggleSidebar());
    await persistor.flush();
    await jeda();
    assert.ok(p.tulisan.length > sebelum);
    assert.deepEqual([...new Set(p.tulisan.slice(sebelum))], ['persist:root']);
    assert.equal(p.isi.get('persist:sesi'), sesiSebelum);
  });

  it('muat ulang: sesi pulih utuh, email dan zona dibaca dari token, pendaftaran kosong, preferensi pulih', async () => {
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    const akun = AKUN(1, { sekolahNama: 'Sekolah Satu' });
    a.store.dispatch(m.user.setUser(akun));
    a.store.dispatch(m.customizer.setTheme('PURPLE_THEME'));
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
    assert.equal(b.store.getState().customizer.activeTheme, 'PURPLE_THEME');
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

describe('migrasi sekali jalan dari bentuk lama (satu kunci)', () => {
  it('login tidak hilang: user dipindah (sanitasi) ke persist:sesi, user dan pendaftaran dibuang dari persist:root, preferensi tetap', async () => {
    const akun = AKUN(1);
    const p = buatPenyimpanan(isiLama(akun));
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(p.sinkron), true);
    const sesi = tersimpan(p, 'persist:sesi');
    assert.equal(sesi.accessToken, akun.accessToken);
    assert.equal('email' in sesi, false, 'bidang di luar daftar izin dibuang');
    assert.equal('timezone_sekolah' in sesi, false);
    const preferensi = tersimpan(p, 'persist:root');
    assert.deepEqual(Object.keys(preferensi).sort(), ['_persist', 'customizer', 'sidebar']);
    assert.doesNotMatch(p.isi.get('persist:root'), /Pendaftar Rahasia|accessToken/);
    const { store } = await buatStore(p);
    assert.equal(store.getState().user.accessToken, akun.accessToken, 'rehidrasi memulihkan login');
    assert.equal(store.getState().user.isLoggedIn, true);
    assert.equal(store.getState().user.email, 'u1@abseninaja.test');
    assert.equal(store.getState().customizer.activeTheme, 'GREEN_THEME');
    assert.deepEqual(store.getState().pendaftaran.pendaftaranSekolah, []);
  });

  it('kunci sesi yang sudah berisi akun lain tidak ditimpa; irisan lama tetap dibuang dari persist:root', () => {
    const lain = AKUN(2);
    const p = buatPenyimpanan(isiLama(AKUN(1)));
    const sesiLain = JSON.stringify({ accessToken: JSON.stringify(lain.accessToken), userId: '2', _persist: '{"version":1,"rehydrated":true}' });
    p.isi.set('persist:sesi', sesiLain);
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(p.sinkron), true);
    assert.equal(p.isi.get('persist:sesi'), sesiLain);
    assert.doesNotMatch(p.isi.get('persist:root'), /accessToken|Pendaftar Rahasia/);
  });

  it('tanpa migrasi (penyimpanan menolak), rehidrasi tidak memuat user atau pendaftaran dari persist:root lama', async () => {
    const p = buatPenyimpanan(isiLama(AKUN(1)));
    const { store } = await buatStore(p);
    assert.equal(store.getState().user.accessToken, null);
    assert.deepEqual(store.getState().pendaftaran.pendaftaranSekolah, []);
    assert.equal(store.getState().customizer.activeTheme, 'GREEN_THEME');
  });

  it('idempoten, dan tahan terhadap penyimpanan kosong, rusak, atau yang melempar', () => {
    const p = buatPenyimpanan(isiLama(AKUN(1)));
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(p.sinkron), true);
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(p.sinkron), false);
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(null), false);
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(buatPenyimpanan().sinkron), false);
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(buatPenyimpanan({ 'persist:root': '{rusak' }).sinkron), false);
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(buatPenyimpanan({ 'persist:root': '"teks"' }).sinkron), false);
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri({ getItem: () => { throw new Error('diblokir'); } }), false);
  });

  it('user lama tanpa token tidak dipindahkan, tetapi tetap dibuang dari persist:root', () => {
    const p = buatPenyimpanan({ 'persist:root': JSON.stringify({ user: JSON.stringify({ name: 'X' }), customizer: '{}', _persist: '{}' }) });
    assert.equal(m.persistensi.migrasiSesiKeKunciSendiri(p.sinkron), true);
    assert.equal(p.isi.has('persist:sesi'), false);
    assert.doesNotMatch(p.isi.get('persist:root'), /"user"/);
  });

  it('migrasi tidak menimpa kunci sesi yang diisi tab lain sesudah pembacaan: pemeriksaan kunci kosong dan tulis satu langkah', () => {
    const p = buatPenyimpanan(isiLama(AKUN(1)));
    const lain = JSON.stringify({ accessToken: JSON.stringify(AKUN(2).accessToken), userId: '2' });
    const asli = p.sinkron.getItem;
    // Tab lain mengisi kunci sesi tepat sesudah pembacaan snapshot lama.
    p.sinkron.getItem = (k) => { const nilai = asli(k); if (k === 'persist:root') p.isi.set('persist:sesi', lain); return nilai; };
    m.persistensi.migrasiSesiKeKunciSendiri(p.sinkron);
    assert.equal(p.isi.get('persist:sesi'), lain);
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
  it('Store.js: sesi lewat adaptor berpemilik, preferensi lewat adaptor polos, migrasi sebelum rehidrasi, kepemilikan dihubungkan ke store', () => {
    const sumber = readFileSync(new URL('./Store.js', import.meta.url), 'utf8');
    assert.match(sumber, /penyimpananSesi: buatPenyimpananBerpemilik\(penyimpananSinkron, kepemilikanSesi\)/);
    assert.match(sumber, /penyimpananPreferensi: buatPenyimpananPolos\(penyimpananSinkron\)/);
    assert.match(sumber, /hubungkanKeStore\(kepemilikanSesi, store\)/);
    assert.ok(sumber.indexOf('migrasiSesiKeKunciSendiri(penyimpananSinkron)') < sumber.indexOf('persistStore(store)'));
    assert.doesNotMatch(sumber, /redux-persist\/lib\/storage/, 'tidak ada penyimpanan polos untuk sesi');
    assert.doesNotMatch(sumber, /blacklist/);
  });

  it('daftar izin: sesi hanya bidang izin (kunci sesi), preferensi hanya customizer dan sidebar (tanpa sesi)', () => {
    assert.deepEqual([...m.persistensi.IRISAN_PREFERENSI], ['customizer', 'sidebar']);
    const pref = m.persistensi.buatKonfigPreferensi({});
    assert.equal(pref.key, 'root');
    assert.deepEqual(pref.whitelist, ['customizer', 'sidebar']);
    assert.equal(pref.version, 2);
    const sesi = m.persistensi.buatKonfigSesi({});
    assert.equal(sesi.key, 'sesi');
    assert.deepEqual(sesi.whitelist, [...m.persistensi.BIDANG_USER_DISIMPAN]);
    assert.ok(!sesi.whitelist.includes('email') && !sesi.whitelist.includes('timezone_sekolah'));
    assert.equal(m.persistensi.KUNCI_SESI, 'persist:sesi');
    assert.equal(m.persistensi.KUNCI_PREFERENSI, 'persist:root');
  });
});
