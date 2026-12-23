// Daftar izin persistensi (SES-W butir 2, putaran 4): sesi di `persist:root` (kunci dan format sama dengan sebelum SES-W, hanya
// bidang izin), preferensi di `persist:preferensi`, `pendaftaran` tidak pernah ditulis, isi lama disaring pada baca, migrasi
// hanya menyalin preferensi, irisan privat dikosongkan saat sesi berakhir, dan jawaban thunk dari sesi lama diabaikan.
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
    userLama: 'src/store/fixture/userSliceSebelumSesW.js',
    pendaftaran: 'src/store/apps/pendaftaran-sekolah/pendaftaranSekolahSlice.jsx',
    thunk: 'src/store/apps/pendaftaran-sekolah/pendaftaranThunks.jsx',
    customizer: 'src/store/customizer/CustomizerSlice.js',
    sidebar: 'src/store/apps/sidebar/sidebarSlice.js',
    cache: 'src/utils/cacheSesi.js',
    sekolah: 'src/utils/sekolahSesi.js',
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

/** Isi `persist:root` seperti yang ditulis versi SEBELUM SES-W: semua irisan, termasuk pendaftaran, dan user utuh (versi -1). */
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
  it('sesi di persist:root (user saja, hanya bidang izin), preferensi di persist:preferensi tanpa user dan pendaftaran', async () => {
    const p = buatPenyimpanan();
    const { store, persistor } = await buatStore(p);
    store.dispatch(m.user.setUser(AKUN(1)));
    store.dispatch(m.pendaftaran.getPendaftaranSekolah(BARIS));
    store.dispatch(m.pendaftaran.searchPendaftaranSekolah('rahasia'));
    store.dispatch(m.customizer.setTheme('GREEN_THEME'));
    await persistor.flush();
    await jeda();
    const akarSesi = tersimpan(p, 'persist:root');
    assert.deepEqual(Object.keys(akarSesi).sort(), ['_persist', 'user'], 'bentuk lama: hanya user dan _persist');
    assert.equal(akarSesi._persist.version, -1, 'versi persist sama dengan sebelum SES-W');
    assert.deepEqual(Object.keys(akarSesi.user).sort(), [...m.persistensi.BIDANG_USER_DISIMPAN].sort());
    assert.equal('email' in akarSesi.user, false);
    assert.equal(akarSesi.user.timezone_sekolah, 'Asia/Jayapura', 'zona disimpan: kompatibel dengan reducer lama pada REHYDRATE');
    assert.equal(akarSesi.user.accessToken, store.getState().user.accessToken);
    const preferensi = tersimpan(p, 'persist:preferensi');
    assert.deepEqual(Object.keys(preferensi).sort(), ['_persist', 'customizer', 'sidebar']);
    assert.equal(preferensi.customizer.activeTheme, 'GREEN_THEME');
    assert.doesNotMatch(p.isi.get('persist:preferensi'), /accessToken|Pendaftar Rahasia|Jalan Pribadi|rahasia/);
    assert.doesNotMatch(p.isi.get('persist:root'), /Pendaftar Rahasia|Jalan Pribadi|rahasia|GREEN_THEME/);
  });

  it('perubahan preferensi hanya menulis persist:preferensi, tidak pernah persist:root', async () => {
    const p = buatPenyimpanan();
    const { store, persistor } = await buatStore(p);
    store.dispatch(m.user.setUser(AKUN(1)));
    await persistor.flush();
    await jeda();
    const sebelum = p.tulisan.length;
    const sesiSebelum = p.isi.get('persist:root');
    store.dispatch(m.customizer.setTheme('RED_THEME'));
    store.dispatch(m.sidebar.toggleSidebar());
    await persistor.flush();
    await jeda();
    assert.ok(p.tulisan.length > sebelum);
    assert.deepEqual([...new Set(p.tulisan.slice(sebelum))], ['persist:preferensi']);
    assert.equal(p.isi.get('persist:root'), sesiSebelum);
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

describe('isi persist:root dari versi lama (lintas versi): hanya user yang dibaca', () => {
  it('login lama (versi -1, user utuh, tema, pendaftaran): sesi dipulihkan, pendaftaran dan irisan lain tidak dimuat dari kunci sesi', async () => {
    const akun = AKUN(1);
    const p = buatPenyimpanan(isiLama(akun));
    const { store } = await buatStore(p);
    const user = store.getState().user;
    assert.equal(user.accessToken, akun.accessToken, 'login tidak hilang tanpa migrasi sesi');
    assert.equal(user.isLoggedIn, true);
    assert.equal(user.email, 'u1@abseninaja.test');
    assert.equal(user.timezone_sekolah, 'Asia/Jayapura');
    assert.deepEqual(store.getState().pendaftaran.pendaftaranSekolah, [], 'pendaftaran dari tab lama tidak dimuat');
    assert.equal(store.getState().pendaftaran.pendaftaranSearch, '');
    assert.notEqual(store.getState().customizer.activeTheme, 'GREEN_THEME', 'tema dari persist:root lama tidak dimuat; sumbernya persist:preferensi');
  });

  it('sanitasi berlaku pada SEMUA versi persist: versi 1, 2, atau tanpa versi', async () => {
    for (const versi of [1, 2, 3, undefined]) {
      const akun = AKUN(4);
      const lama = isiLama(akun);
      const akar = JSON.parse(lama['persist:root']);
      akar._persist = JSON.stringify({ version: versi, rehydrated: true });
      akar.pendaftaran = JSON.stringify({ pendaftaranSekolah: BARIS, currentFilter: 'all', pendaftaranSearch: 'rahasia' });
      const p = buatPenyimpanan({ 'persist:root': JSON.stringify(akar) });
      const { store } = await buatStore(p);
      assert.equal(store.getState().user.userId, 4, `versi ${versi}: sesi dipulihkan`);
      assert.deepEqual(store.getState().pendaftaran.pendaftaranSekolah, [], `versi ${versi}: pendaftaran tidak dimuat`);
    }
  });

  it('bidang di luar daftar izin pada user lama dibuang saat dibaca (mis. kunci tak dikenal)', async () => {
    const akun = AKUN(5);
    const lama = JSON.parse(isiLama(akun)['persist:root']);
    lama.user = JSON.stringify({ ...JSON.parse(lama.user), bidangAsing: 'jangan dimuat', sandi: 'rahasia' });
    const { store } = await buatStore(buatPenyimpanan({ 'persist:root': JSON.stringify(lama) }));
    assert.equal(store.getState().user.userId, 5);
    assert.equal('bidangAsing' in store.getState().user, false);
    assert.equal('sandi' in store.getState().user, false);
  });

  it('penulisan sesi sesudah rehidrasi bentuk lama memakai kunci dan format yang sama (versi -1, user saja)', async () => {
    const akun = AKUN(1);
    const p = buatPenyimpanan(isiLama(akun));
    const { store, persistor } = await buatStore(p);
    store.dispatch(m.user.setDataSekolah({ sekolahNama: 'Sekolah Baru' }));
    await persistor.flush();
    await jeda();
    const akar = tersimpan(p, 'persist:root');
    assert.deepEqual(Object.keys(akar).sort(), ['_persist', 'user']);
    assert.equal(akar.user.sekolahNama, 'Sekolah Baru');
    assert.equal(akar._persist.version, -1);
  });
});

describe('salinPreferensiLama: migrasi kosmetik, tidak pernah menyentuh persist:root', () => {
  it('persist:preferensi belum ada: customizer dan sidebar disalin, persist:root TIDAK ditulis atau diubah', async () => {
    const akun = AKUN(1);
    const p = buatPenyimpanan(isiLama(akun));
    const asli = p.isi.get('persist:root');
    assert.equal(m.persistensi.salinPreferensiLama(p.sinkron), true);
    assert.equal(p.isi.get('persist:root'), asli, 'kunci sesi tidak diubah satu bita pun');
    assert.deepEqual(p.tulisan, ['persist:preferensi'], 'satu-satunya tulisan adalah kunci preferensi');
    const pref = tersimpan(p, 'persist:preferensi');
    assert.deepEqual(Object.keys(pref).sort(), ['_persist', 'customizer', 'sidebar']);
    assert.doesNotMatch(p.isi.get('persist:preferensi'), /accessToken|Pendaftar Rahasia/);
    const { store } = await buatStore(p);
    assert.equal(store.getState().customizer.activeTheme, 'GREEN_THEME', 'tema lama terbawa');
    assert.equal(store.getState().user.accessToken, akun.accessToken, 'login tetap ada');
  });

  it('persist:preferensi sudah ada: tidak ditimpa', () => {
    const p = buatPenyimpanan({ ...isiLama(AKUN(1)), 'persist:preferensi': '{"customizer":"{\\"activeTheme\\":\\"BLUE_THEME\\"}"}' });
    const sebelum = p.isi.get('persist:preferensi');
    assert.equal(m.persistensi.salinPreferensiLama(p.sinkron), false);
    assert.equal(p.isi.get('persist:preferensi'), sebelum);
  });

  it('idempoten, dan tahan terhadap penyimpanan kosong, rusak, atau yang melempar; kegagalan tidak memengaruhi sesi', async () => {
    const p = buatPenyimpanan(isiLama(AKUN(1)));
    assert.equal(m.persistensi.salinPreferensiLama(p.sinkron), true);
    assert.equal(m.persistensi.salinPreferensiLama(p.sinkron), false);
    assert.equal(m.persistensi.salinPreferensiLama(buatPenyimpanan().sinkron), false);
    assert.equal(m.persistensi.salinPreferensiLama(buatPenyimpanan({ 'persist:root': '{rusak' }).sinkron), false);
    assert.equal(m.persistensi.salinPreferensiLama(buatPenyimpanan({ 'persist:root': '"teks"' }).sinkron), false);
    assert.equal(m.persistensi.salinPreferensiLama({ getItem: () => { throw new Error('diblokir'); } }), false);
    const menolak = buatPenyimpanan(isiLama(AKUN(1)));
    menolak.sinkron.setItem = () => { throw new Error('kuota'); };
    assert.equal(m.persistensi.salinPreferensiLama(menolak.sinkron), false);
    const { store } = await buatStore(menolak);
    assert.equal(store.getState().user.userId, 1, 'sesi tetap pulih walau migrasi preferensi gagal');
  });

  it('isi preferensi lama yang rusak (bukan JSON) dilewati tanpa menulis apa pun', () => {
    const p = buatPenyimpanan({ 'persist:root': JSON.stringify({ customizer: '{rusak', sidebar: 'x' }) });
    assert.equal(m.persistensi.salinPreferensiLama(p.sinkron), false);
    assert.equal(p.isi.has('persist:preferensi'), false);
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
  it('Store.js: sesi lewat adaptor berpemilik, preferensi lewat adaptor polos, salin preferensi sebelum rehidrasi, TANPA migrasi sesi', () => {
    const sumber = readFileSync(new URL('./Store.js', import.meta.url), 'utf8');
    assert.match(sumber, /penyimpananSesi: buatPenyimpananBerpemilik\(penyimpananSinkron, kepemilikanSesi\)/);
    assert.match(sumber, /penyimpananPreferensi: buatPenyimpananPolos\(penyimpananSinkron\)/);
    assert.match(sumber, /hubungkanKeStore\(kepemilikanSesi, store\)/);
    const salin = sumber.indexOf('salinPreferensiLama(penyimpananSinkron)');
    assert.ok(salin >= 0, 'preferensi lama disalin saat aplikasi dimuat');
    assert.ok(salin < sumber.indexOf('persistStore(store)'), 'sebelum rehidrasi');
    assert.doesNotMatch(sumber, /migrasiSesiKeKunciSendiri/, 'user tidak dimigrasi');
    assert.doesNotMatch(sumber, /redux-persist\/lib\/storage/, 'tidak ada penyimpanan polos untuk sesi');
    assert.doesNotMatch(sumber, /blacklist/);
  });

  it('daftar izin: sesi (persist:root, versi -1, hanya user, transform bidang izin), preferensi (persist:preferensi, dua irisan)', () => {
    assert.deepEqual([...m.persistensi.IRISAN_PREFERENSI], ['customizer', 'sidebar']);
    const pref = m.persistensi.buatKonfigPreferensi({});
    assert.equal(pref.key, 'preferensi');
    assert.deepEqual(pref.whitelist, ['customizer', 'sidebar']);
    const sesi = m.persistensi.buatKonfigSesi({});
    assert.equal(sesi.key, 'root');
    assert.equal(sesi.version, -1, 'versi persist sama dengan sebelum SES-W');
    assert.deepEqual(sesi.whitelist, ['user']);
    assert.equal(sesi.migrate, undefined, 'tanpa migrasi berangka pada kunci sesi');
    assert.ok(!m.persistensi.BIDANG_USER_DISIMPAN.includes('email'));
    assert.ok(m.persistensi.BIDANG_USER_DISIMPAN.includes('timezone_sekolah'));
    assert.equal(m.persistensi.KUNCI_SESI, 'persist:root');
    assert.equal(m.persistensi.KUNCI_PREFERENSI, 'persist:preferensi');
  });
});

describe('Store.js nyata dengan localStorage tiruan (kabel produksi)', () => {
  const muatStore = async (isi) => {
    const peta = new Map(Object.entries(isi));
    globalThis.localStorage = {
      getItem: (k) => peta.get(k) ?? null,
      setItem: (k, v) => { peta.set(k, String(v)); },
      removeItem: (k) => { peta.delete(k); },
      clear: () => { peta.clear(); },
    };
    try {
      const modul = await muatModulUji({ store: 'src/store/Store.js' });
      const { store, persistor } = modul.store;
      await new Promise((resolve) => {
        if (persistor.getState().bootstrapped) resolve();
        else persistor.subscribe(() => { if (persistor.getState().bootstrapped) resolve(); });
      });
      await persistor.flush();
      await jeda(20);
      return { store, persistor, peta };
    } finally {
      delete globalThis.localStorage;
    }
  };

  it('boot dari persist:root versi lama: login tetap, tema disalin ke persist:preferensi, pendaftaran tidak dimuat, persist:root hanya berisi user', async () => {
    const akun = AKUN(1);
    const { store, peta } = await muatStore(isiLama(akun));
    assert.equal(store.getState().user.accessToken, akun.accessToken, 'pengguna yang sudah masuk tetap masuk');
    assert.equal(store.getState().customizer.activeTheme, 'GREEN_THEME');
    assert.deepEqual(store.getState().pendaftaran.pendaftaranSekolah, []);
    assert.match(peta.get('persist:preferensi'), /GREEN_THEME/);
    const akar = JSON.parse(peta.get('persist:root'));
    assert.deepEqual(Object.keys(akar).sort(), ['_persist', 'user'], 'pendaftaran dan tema lama hilang dari kunci sesi');
    assert.doesNotMatch(peta.get('persist:root'), /Pendaftar Rahasia|Jalan Pribadi/);
  });

  it('boot tanpa isi: sesi kosong dan tidak ada tulisan sesi yang menghidupkan apa pun', async () => {
    const { store, peta } = await muatStore({});
    assert.equal(store.getState().user.accessToken, null);
    assert.doesNotMatch(peta.get('persist:root') ?? '', /accessToken":"[^n]/);
  });
});

describe('rollback: reducer user ASLI dari 1ca956a membaca snapshot yang ditulis kode baru', () => {
  const ZONA = ['Asia/Jakarta', 'Asia/Makassar', 'Asia/Jayapura'];

  /** Store dengan konfigurasi dan reducer user SEBELUM SES-W: satu kunci `root`, tanpa daftar izin dan tanpa penjaga. */
  async function buatStoreLama(penyimpanan) {
    const akar = m.redux.combineReducers({
      user: m.userLama.default, customizer: m.customizer.default, sidebar: m.sidebar.default, pendaftaran: m.pendaftaran.default,
    });
    const store = m.rtk.configureStore({
      reducer: m.persist.persistReducer({ key: 'root', storage: penyimpanan.mesin, timeout: 0 }, akar),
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

  ZONA.forEach((zona) => {
    it(`zona ${zona}: sesi yang ditulis kode baru pulih utuh pada reducer lama (token, userId, isLoggedIn, zona)`, async () => {
      const akun = AKUN(7, { accessToken: token({ userId: 7, role: 'super admin', email: 'u7@abseninaja.test', timezone_sekolah: zona }) });
      const p = buatPenyimpanan();
      const baru = await buatStore(p);
      baru.store.dispatch(m.user.setUser(akun));
      await baru.persistor.flush();
      await jeda();
      const lama = await buatStoreLama(p);
      const user = lama.store.getState().user;
      assert.equal(user.accessToken, akun.accessToken, 'token');
      assert.equal(user.userId, 7, 'userId');
      assert.equal(user.isLoggedIn, true, 'isLoggedIn');
      assert.equal(user.timezone_sekolah, zona, 'zona');
      // Persistoid lama menulis state itu kembali ke kunci bersama; sesi tetap sama untuk pembaca baru.
      await lama.persistor.flush();
      await jeda();
      const lagi = await buatStore(p);
      assert.equal(lagi.store.getState().user.accessToken, akun.accessToken);
      assert.equal(lagi.store.getState().user.timezone_sekolah, zona);
    });
  });

  it('kontrol negatif: tanpa zona di snapshot, reducer lama mengubah state saat REHYDRATE dan sesi WIT hilang (alasan zona disimpan)', async () => {
    const akun = AKUN(8, { accessToken: token({ userId: 8, role: 'super admin', timezone_sekolah: 'Asia/Jayapura' }) });
    const p = buatPenyimpanan();
    const baru = await buatStore(p);
    baru.store.dispatch(m.user.setUser(akun));
    await baru.persistor.flush();
    await jeda();
    const akar = JSON.parse(p.isi.get('persist:root'));
    const user = JSON.parse(akar.user);
    delete user.timezone_sekolah;
    akar.user = JSON.stringify(user);
    p.isi.set('persist:root', JSON.stringify(akar));
    const lama = await buatStoreLama(p);
    assert.equal(lama.store.getState().user.accessToken, null, 'tanpa zona di snapshot sesi WIT hilang pada reducer lama');
  });

  it('snapshot baru dengan bidang yang tidak dikenal reducer lama (sekolahId) tidak merusak pembaca lama', async () => {
    const akun = AKUN(9);
    const p = buatPenyimpanan();
    const baru = await buatStore(p);
    baru.store.dispatch(m.user.setUser(akun));
    baru.store.dispatch(m.user.setDataSekolah({ sekolah_id: 20, sekolahNama: 'Sekolah Dua Puluh' }));
    await baru.persistor.flush();
    await jeda();
    assert.equal(JSON.parse(JSON.parse(p.isi.get('persist:root')).user).sekolahId, 20);
    const lama = await buatStoreLama(p);
    assert.equal(lama.store.getState().user.accessToken, akun.accessToken);
    assert.equal(lama.store.getState().user.sekolahNama, 'Sekolah Dua Puluh');
  });

  it('snapshot tanpa zona dari rilis sebelumnya dibaca kode baru: zona dari token', async () => {
    const akun = AKUN(10, { accessToken: token({ userId: 10, role: 'super admin', timezone_sekolah: 'Asia/Makassar' }) });
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    a.store.dispatch(m.user.setUser(akun));
    await a.persistor.flush();
    await jeda();
    const akar = JSON.parse(p.isi.get('persist:root'));
    const user = JSON.parse(akar.user);
    delete user.timezone_sekolah;
    akar.user = JSON.stringify(user);
    p.isi.set('persist:root', JSON.stringify(akar));
    const b = await buatStore(p);
    assert.equal(b.store.getState().user.timezone_sekolah, 'Asia/Makassar');
    assert.equal(b.store.getState().user.accessToken, akun.accessToken);
  });
});

describe('larik fitur diketahui atau tidak (FITUR-W putaran 2): penanda TIDAK disimpan, rehidrasi selalu tidak diketahui', () => {
  const SEKOLAH = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };
  const MATI = (user) => m.sekolah.fiturDinyatakanMati(user, 'presensi_pegawai');
  const sesiTertulis = (p) => JSON.parse(JSON.parse(p.isi.get('persist:root')).user);
  const BIDANG_SEBELUM_FITUR_W = [
    'name', 'role', 'userId', 'accessToken', 'isLoggedIn', 'deviceId', 'isKepalaJurusan', 'isGuruMapel', 'personas',
    'daftarPersona', 'sekolahNama', 'sekolahId', 'bentukPendidikan', 'fiturAktif', 'timezone_sekolah',
  ];
  /** Tulis ulang `user` di persist:root lewat fungsi `ubah` (objek bidang), seperti tab versi lain. */
  const ubahTersimpan = (p, ubah) => {
    const akar = JSON.parse(p.isi.get('persist:root'));
    akar.user = JSON.stringify(ubah(JSON.parse(akar.user)));
    p.isi.set('persist:root', JSON.stringify(akar));
  };
  /** Reducer user ASLI sebelum SES-W (1ca956a) dengan konfigurasi persist lama: satu kunci root, tanpa daftar izin. */
  async function buatStoreLama(penyimpanan) {
    const akar = m.redux.combineReducers({
      user: m.userLama.default, customizer: m.customizer.default, sidebar: m.sidebar.default, pendaftaran: m.pendaftaran.default,
    });
    const store = m.rtk.configureStore({
      reducer: m.persist.persistReducer({ key: 'root', storage: penyimpanan.mesin, timeout: 0 }, akar),
      middleware: (gdm) => gdm({ serializableCheck: false, immutableCheck: false }),
    });
    const persistor = m.persist.persistStore(store);
    await new Promise((resolve) => {
      if (persistor.getState().bootstrapped) resolve();
      else persistor.subscribe(() => { if (persistor.getState().bootstrapped) resolve(); });
    });
    return { store, persistor };
  }
  const tulisTabLama = async (p, aksi) => {
    const lama = await buatStoreLama(p);
    aksi(lama.store);
    await lama.persistor.flush();
    await jeda();
    return lama;
  };

  it('penanda tidak ada di daftar izin dan snapshot berformat sama dengan sebelum FITUR-W', async () => {
    assert.ok(!m.persistensi.BIDANG_USER_DISIMPAN.includes('fiturAktifDiketahui'));
    assert.deepEqual([...m.persistensi.BIDANG_USER_DISIMPAN], BIDANG_SEBELUM_FITUR_W);
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    a.store.dispatch(m.user.setUser(AKUN(21, { ...SEKOLAH, sekolahId: 21, fiturAktif: ['presensi_pegawai'] })));
    await a.persistor.flush();
    await jeda();
    const tertulis = sesiTertulis(p);
    assert.equal(a.store.getState().user.fiturAktifDiketahui, true, 'dalam sesi ini penanda true');
    assert.ok(!('fiturAktifDiketahui' in tertulis), 'tidak ikut tertulis');
    assert.deepEqual(Object.keys(tertulis).sort(), BIDANG_SEBELUM_FITUR_W.filter((k) => k !== 'email').sort());
    assert.deepEqual(tertulis.fiturAktif, ['presensi_pegawai']);
  });

  it('muat ulang dari snapshot yang ditulis kode baru: larik pulih apa adanya, penanda SELALU false, gerbang tidak memblokir', async () => {
    for (const fitur of [undefined, [], ['lad'], ['lad', 'presensi_pegawai']]) {
      const p = buatPenyimpanan();
      const a = await buatStore(p);
      a.store.dispatch(m.user.setUser(AKUN(22, { ...SEKOLAH, ...(fitur === undefined ? {} : { fiturAktif: fitur }) })));
      await a.persistor.flush();
      await jeda();
      const b = await buatStore(p);
      const user = b.store.getState().user;
      assert.equal(user.isLoggedIn, true);
      assert.equal(user.sekolahNama, 'MTs Contoh');
      assert.equal(user.fiturAktifDiketahui, false, JSON.stringify(fitur));
      assert.deepEqual(user.fiturAktif, fitur ?? []);
      assert.equal(MATI(user), false, JSON.stringify(fitur));
      assert.equal(m.sekolah.pilihPresensiDinyatakanMati(b.store.getState()), false);
      assert.equal(m.sekolah.fiturAktifUntukMenu(user), null, 'menu: item bertanda tersembunyi sampai konteks tiba');
    }
  });

  it('sesudah rehidrasi, konteks yang MEMBAWA larik menaikkan status; konteks tanpa larik tidak', async () => {
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    a.store.dispatch(m.user.setUser(AKUN(23, { ...SEKOLAH, fiturAktif: [] })));
    await a.persistor.flush();
    await jeda();
    const b = await buatStore(p);
    b.store.dispatch(m.user.setKonteks({ ...SEKOLAH, persona: [] }));
    assert.equal(b.store.getState().user.fiturAktifDiketahui, false);
    assert.equal(MATI(b.store.getState().user), false);
    b.store.dispatch(m.user.setKonteks({ ...SEKOLAH, fiturAktif: [] }));
    assert.equal(b.store.getState().user.fiturAktifDiketahui, true);
    assert.equal(MATI(b.store.getState().user), true, '[] eksplisit dari konteks segar memblokir');
    b.store.dispatch(m.user.setDataSekolah({ fiturAktif: ['presensi_pegawai'] }));
    assert.equal(MATI(b.store.getState().user), false);
    assert.deepEqual(m.sekolah.fiturAktifUntukMenu(b.store.getState().user), ['presensi_pegawai']);
  });

  it('snapshot dengan penanda dari versi percobaan (true atau false, sah atau tidak) diabaikan: selalu false', async () => {
    for (const penanda of [true, false, 'ya', null, 1]) {
      const p = buatPenyimpanan(isiLama(AKUN(24)));
      ubahTersimpan(p, (user) => ({ ...user, ...SEKOLAH, fiturAktif: [], fiturAktifDiketahui: penanda }));
      const b = await buatStore(p);
      const user = b.store.getState().user;
      assert.equal(user.isLoggedIn, true);
      assert.equal(user.fiturAktifDiketahui, false, `penanda ${JSON.stringify(penanda)}`);
      assert.equal(MATI(user), false);
    }
  });

  it('snapshot lama (tanpa penanda): semua bentuk dibaca tidak diketahui; larik rusak menjadi []; sesi tetap login', async () => {
    const kasus = [
      [{ fiturAktif: ['lad', 'presensi_pegawai'], ...SEKOLAH }, ['lad', 'presensi_pegawai']],
      [{ fiturAktif: ['lad'], ...SEKOLAH }, ['lad']],
      [{ fiturAktif: [], ...SEKOLAH }, []],
      [{ fiturAktif: [], sekolahNama: null, bentukPendidikan: null }, []],
      [{ ...SEKOLAH }, []],
      [{ fiturAktif: null, ...SEKOLAH }, []],
      [{ fiturAktif: 'presensi_pegawai', ...SEKOLAH }, []],
    ];
    for (const [tambahan, larik] of kasus) {
      const p = buatPenyimpanan(isiLama(AKUN(25)));
      ubahTersimpan(p, (user) => {
        const baru = { ...user, ...tambahan };
        if (!('fiturAktif' in tambahan)) delete baru.fiturAktif;
        return baru;
      });
      const b = await buatStore(p);
      const user = b.store.getState().user;
      assert.equal(user.isLoggedIn, true, JSON.stringify(tambahan));
      assert.equal(user.fiturAktifDiketahui, false, JSON.stringify(tambahan));
      assert.deepEqual(user.fiturAktif, larik);
      assert.equal(MATI(user), false, 'tidak ada keadaan lama atau ambigu yang memblokir');
    }
  });

  it('sesi presensi terbatas (SAJA) dari snapshot: jawaban konteks terbatas tanpa larik tidak pernah memblokir', async () => {
    const p = buatPenyimpanan(isiLama(AKUN(26)));
    ubahTersimpan(p, (user) => ({ ...user, ...SEKOLAH, sekolahId: 5, fiturAktif: [] }));
    const b = await buatStore(p);
    b.store.dispatch(m.user.setKonteks({ sekolah_id: 5, persona: [{ kode: 'presensi_pegawai' }] }));
    assert.equal(b.store.getState().user.fiturAktifDiketahui, false);
    assert.equal(MATI(b.store.getState().user), false);
  });

  it('LAMA ke BARU: tab versi lama (reducer 1ca956a asli) mengubah larik lalu menulis ulang; kode baru membaca tidak diketahui, menu dan gerbang mengikuti larik sesudah konteks', async () => {
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    a.store.dispatch(m.user.setUser(AKUN(27, { ...SEKOLAH, fiturAktif: ['lad'] })));
    await a.persistor.flush();
    await jeda();
    await tulisTabLama(p, (toko) => toko.dispatch(m.userLama.setDataSekolah({ fiturAktif: ['lad', 'presensi_pegawai'] })));
    const b = await buatStore(p);
    let user = b.store.getState().user;
    assert.deepEqual(user.fiturAktif, ['lad', 'presensi_pegawai'], 'larik yang ditulis tab lama terbaca');
    assert.equal(user.fiturAktifDiketahui, false);
    assert.equal(MATI(user), false, 'sebelum konteks: tidak memblokir');
    assert.equal(m.sekolah.fiturAktifUntukMenu(user), null);
    b.store.dispatch(m.user.setKonteks({ ...SEKOLAH, fiturAktif: ['lad', 'presensi_pegawai'] }));
    user = b.store.getState().user;
    assert.equal(user.fiturAktifDiketahui, true);
    assert.deepEqual(m.sekolah.fiturAktifUntukMenu(user), ['lad', 'presensi_pegawai']);
    assert.equal(MATI(user), false);
    b.store.dispatch(m.user.setKonteks({ ...SEKOLAH, fiturAktif: ['lad'] }));
    assert.equal(MATI(b.store.getState().user), true, 'konteks berikutnya tanpa presensi memblokir');
  });

  it('LAMA ke BARU: tab lama menulis [] dari konteks campuran (null) sesudah kode baru menyimpan larik berisi: tidak memblokir sebelum konteks', async () => {
    const p = buatPenyimpanan();
    const a = await buatStore(p);
    a.store.dispatch(m.user.setUser(AKUN(28, { ...SEKOLAH, fiturAktif: ['presensi_pegawai'] })));
    await a.persistor.flush();
    await jeda();
    await tulisTabLama(p, (toko) => toko.dispatch(m.userLama.setDataSekolah({ fiturAktif: null })));
    assert.deepEqual(sesiTertulis(p).fiturAktif, [], 'tab lama menulis [] ');
    const b = await buatStore(p);
    const user = b.store.getState().user;
    assert.equal(user.sekolahNama, 'MTs Contoh');
    assert.equal(user.fiturAktifDiketahui, false);
    assert.equal(MATI(user), false, 'tanpa penanda tersimpan, [] hasil tulis tab lama tidak memblokir');
    b.store.dispatch(m.user.setKonteks({ ...SEKOLAH, fiturAktif: ['presensi_pegawai'] }));
    assert.deepEqual(m.sekolah.fiturAktifUntukMenu(b.store.getState().user), ['presensi_pegawai']);
  });

  it('LAMA ke BARU: tulis ulang tab lama tanpa mengubah apa pun, lalu dibaca kode baru dan ditulis lagi: sesi dan larik utuh', async () => {
    for (const fitur of [undefined, [], ['presensi_pegawai']]) {
      const akun = AKUN(29, { ...SEKOLAH, ...(fitur === undefined ? {} : { fiturAktif: fitur }) });
      const p = buatPenyimpanan();
      const baru = await buatStore(p);
      baru.store.dispatch(m.user.setUser(akun));
      await baru.persistor.flush();
      await jeda();
      const lama = await tulisTabLama(p, () => {});
      const user = lama.store.getState().user;
      assert.equal(user.isLoggedIn, true, 'sesi tetap login pada reducer lama');
      assert.equal(user.accessToken, akun.accessToken);
      assert.equal(user.sekolahNama, 'MTs Contoh');
      assert.deepEqual(user.fiturAktif, fitur ?? []);
      const lagi = await buatStore(p);
      const u = lagi.store.getState().user;
      assert.equal(u.isLoggedIn, true);
      assert.equal(u.accessToken, akun.accessToken);
      assert.deepEqual(u.fiturAktif, fitur ?? []);
      assert.equal(u.fiturAktifDiketahui, false);
    }
  });
});
