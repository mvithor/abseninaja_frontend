// Setiap jalur yang mengosongkan sesi tanpa muat ulang halaman juga mengosongkan cache kueri dan mutasi,
// dan keluar yang lambat tidak menyisakan sesi yang masih bisa dipakai mengirim.
// Yang dipakai sungguhan: userSlice, TanStack Query, axiosInstance beserta interceptornya, useLogout, AuthLogin.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import { setImmediate as giliranBerikut } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { MutationObserver, QueryClient, onlineManager } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from './ujiKomponen.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const akun = (userId) => ({
  name: `Admin ${userId}`,
  role: 'admin sekolah',
  userId,
  deviceId: `perangkat-${userId}`,
  accessToken: jwt({ userId, name: `Admin ${userId}`, role: 'admin sekolah', exp: 4102444800 }),
});
const A = akun(1);
const B = akun(2);

const giliran = async (n = 10) => { for (let i = 0; i < n; i += 1) await giliranBerikut(); };

let m;
let queryClient;
let navigasi;
let kiriman;
let jawab;

before(async () => {
  globalThis.localStorage = { clear: () => {} };
  globalThis.sessionStorage = { clear: () => {} };
  globalThis.window = { location: { pathname: '/login', href: '' } };
  m = await muatModulUji({
    cache: 'src/utils/cacheSesi.js',
    toko: 'src/store/Store',
    aksi: 'src/store/apps/user/userSlice',
    keluar: 'src/hooks/useLogout.js',
    http: 'src/utils/axiosInstance.js',
    masuk: 'src/views/authentication/authForms/AuthLogin.jsx',
    penanda: 'src/utils/penandaSesiBerakhir.js',
    penjaga: 'src/utils/penjagaSesi.js',
  }, {
    tiruan: {
      '(^|/)store/Store$': `
        import { configureStore } from '@reduxjs/toolkit';
        import user from 'src/store/apps/user/userSlice';
        export const store = configureStore({ reducer: { user } });
        export const persistor = { purge: async () => {} };
      `,
      '(^|/)Alerts$': 'export default function Alerts() { return null; }',
      'DummyAkunHint$': 'export default function DummyAkunHint() { return null; }',
    },
  });
  m.http.default.defaults.adapter = async (config) => {
    kiriman.push({
      url: config.url,
      auth: config.headers.Authorization ?? null,
      perangkat: config.headers['x-device-id'] ?? null,
    });
    const hasil = await jawab(config);
    if (hasil instanceof Error) throw Object.assign(hasil, { config });
    return { status: 200, statusText: 'OK', headers: {}, data: {}, config, ...hasil };
  };
});

const dispatch = (aksi) => m.toko.store.dispatch(aksi);
const sesi = () => m.toko.store.getState().user;

beforeEach(() => {
  dispatch(m.aksi.clearUser());
  queryClient = new QueryClient();
  queryClient.mount();
  navigasi = [];
  kiriman = [];
  jawab = async () => ({});
  globalThis.window.location = { pathname: '/login', href: '' };
  globalThis.__uji = {
    get state() { return m.toko.store.getState(); },
    dispatch,
    navigate: (...a) => navigasi.push(a),
    queryClient,
    location: { pathname: '/login', search: '' },
  };
});

afterEach(() => {
  onlineManager.setOnline(true);
  queryClient.unmount();
  queryClient.clear();
});

/** Isi cache milik akun aktif: satu data kueri dan satu mutasi yang terjeda karena luring. */
const isiCache = async () => {
  const terkirim = [];
  queryClient.setQueryData(['siswa'], [{ nama: 'Murid Akun A' }]);
  onlineManager.setOnline(false);
  new MutationObserver(queryClient, { mutationFn: async () => { terkirim.push(sesi().accessToken); } })
    .mutate().catch(() => {});
  await giliran();
  assert.equal(queryClient.getMutationCache().getAll()[0]?.state.isPaused, true);
  return terkirim;
};

const cacheKosong = async (terkirim) => {
  assert.equal(queryClient.getQueryCache().getAll().length, 0, 'cache kueri masih berisi');
  assert.equal(queryClient.getMutationCache().getAll().length, 0, 'cache mutasi masih berisi');
  onlineManager.setOnline(true);
  await queryClient.resumePausedMutations();
  await giliran();
  assert.deepEqual(terkirim, [], 'mutasi terjeda milik sesi lama masih terkirim');
};

describe('pasangPembersihCacheSesi', () => {
  const pasang = () => m.cache.pasangPembersihCacheSesi({ store: m.toko.store, queryClient });

  it('sesi dikosongkan: cache kueri dan mutasi ikut kosong', async () => {
    dispatch(m.aksi.setUser(A));
    const lepas = pasang();
    const terkirim = await isiCache();
    dispatch(m.aksi.clearUser());
    await cacheKosong(terkirim);
    lepas();
  });

  it('akun berganti tanpa dikosongkan lebih dulu: cache ikut kosong', async () => {
    dispatch(m.aksi.setUser(A));
    const lepas = pasang();
    const terkirim = await isiCache();
    dispatch(m.aksi.setUser(B));
    await cacheKosong(terkirim);
    lepas();
  });

  it('muat awal sesi tersimpan, pembaruan persona, dan token baru akun yang sama tidak mengosongkan cache', () => {
    const lepas = pasang();
    queryClient.setQueryData(['publik'], 1);
    dispatch(m.aksi.setUser(A));
    dispatch(m.aksi.setDaftarPersona([]));
    dispatch(m.aksi.setUser({ ...A, accessToken: jwt({ userId: 1, exp: 4102444801 }) }));
    assert.equal(queryClient.getQueryData(['publik']), 1);
    lepas();
  });

  it('keluar paksa karena 401 di halaman login (tanpa muat ulang) mengosongkan cache', async () => {
    dispatch(m.aksi.setUser(A));
    const lepas = pasang();
    const terkirim = await isiCache();
    jawab = async () => Object.assign(new Error('401'), { response: { status: 401, data: {} } });
    await assert.rejects(m.http.default.get('/api/v1/apa-saja'));
    assert.equal(sesi().accessToken, null);
    assert.equal(globalThis.window.location.href, '', 'tidak ada muat ulang halaman');
    await cacheKosong(terkirim);
    lepas();
  });

  it('saatBerakhir dipanggil sekali per sesi yang berakhir atau berganti, tidak untuk pembaruan biasa', () => {
    let jumlah = 0;
    dispatch(m.aksi.setUser(A));
    const lepas = m.cache.pasangPembersihCacheSesi({ store: m.toko.store, queryClient, saatBerakhir: () => { jumlah += 1; } });
    dispatch(m.aksi.setDaftarPersona([]));
    dispatch(m.aksi.setUser({ ...A, accessToken: jwt({ userId: 1, exp: 4102444801 }) }));
    assert.equal(jumlah, 0);
    dispatch(m.aksi.setUser(B));
    assert.equal(jumlah, 1);
    dispatch(m.aksi.clearUser());
    assert.equal(jumlah, 2);
    lepas();
  });

  it('sesi berakhir membuang sisa penyimpanan fitur dummy (pembekalan-pkl-plan-v1) dan membiarkan kunci lain', () => {
    const isi = new Map([['pembekalan-pkl-plan-v1', '{"rencana":"nama murid"}'], ['kunci-lain', '1']]);
    const asli = globalThis.localStorage;
    globalThis.localStorage = { clear: () => {}, removeItem: (k) => { isi.delete(k); }, getItem: (k) => isi.get(k) ?? null };
    try {
      dispatch(m.aksi.setUser(A));
      const lepas = pasang();
      dispatch(m.aksi.setDaftarPersona([]));
      assert.equal(isi.has('pembekalan-pkl-plan-v1'), true, 'pembaruan biasa tidak menghapusnya');
      dispatch(m.aksi.clearUser());
      assert.equal(isi.has('pembekalan-pkl-plan-v1'), false);
      assert.equal(isi.get('kunci-lain'), '1');
      lepas();
      // Akun berganti tanpa keluar lebih dulu juga menghapusnya.
      isi.set('pembekalan-pkl-plan-v1', 'sisa');
      dispatch(m.aksi.setUser(A));
      const lepas2 = pasang();
      dispatch(m.aksi.setUser(B));
      assert.equal(isi.has('pembekalan-pkl-plan-v1'), false);
      lepas2();
    } finally {
      globalThis.localStorage = asli;
    }
  });

  it('penyimpanan yang melempar atau tidak ada tidak menggagalkan pembersihan sesi', async () => {
    const asli = globalThis.localStorage;
    globalThis.localStorage = { clear: () => {}, removeItem: () => { throw new Error('diblokir'); } };
    try {
      dispatch(m.aksi.setUser(A));
      const lepas = pasang();
      const terkirim = await isiCache();
      dispatch(m.aksi.clearUser());
      await cacheKosong(terkirim);
      lepas();
    } finally {
      globalThis.localStorage = asli;
    }
  });

  it('aplikasi memasangnya pada store dan klien kueri yang dipakai', () => {
    const sumber = readFileSync(new URL('../index.jsx', import.meta.url), 'utf8');
    assert.match(sumber, /^pasangPembersihCacheSesi\(\{ store, queryClient, saatBerakhir: akhiriSesiDashboardKepala \}\);$/m);
  });
});

describe('AuthLogin mengosongkan cache bersama sesi', () => {
  it('?expired', async (t) => {
    dispatch(m.aksi.setUser(A));
    const terkirim = await isiCache();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    globalThis.__uji.location = { pathname: '/login', search: '?expired=true' };
    renderDangkal(m.masuk.default, {});
    t.mock.timers.reset();
    assert.equal(sesi().accessToken, null);
    await cacheKosong(terkirim);
  });

  const kirimLogin = async () => {
    const r = renderDangkal(m.masuk.default, {});
    const isian = (id) => cariSemua(r.render(), (el) => el.props.id === id)[0];
    isian('email').props.onChange({ target: { value: 'b@sekolah.sch.id' } });
    isian('password').props.onChange({ target: { value: 'rahasia123' } });
    await cariSemua(r.render(), (el) => el.props.component === 'form')[0].props.onSubmit({ preventDefault: () => {} });
  };

  it('masuk gagal', async () => {
    const terkirim = await isiCache();
    queryClient.unmount();
    onlineManager.setOnline(true);
    jawab = async () => Object.assign(new Error('401'), { response: { status: 401, data: { msg: 'salah' } } });
    await kirimLogin();
    await cacheKosong(terkirim);
  });

  it('akun tanpa portal', async () => {
    const terkirim = await isiCache();
    queryClient.unmount();
    jawab = async () => ({ data: { accessToken: jwt({ userId: 9, role: 'peran-asing', exp: 4102444800 }) } });
    await kirimLogin();
    await cacheKosong(terkirim);
  });
});

describe('?expired dan kepemilikan sesi', () => {
  const pasangPenanda = () => {
    const isi = new Map();
    const asli = globalThis.sessionStorage;
    globalThis.sessionStorage = {
      clear: () => isi.clear(), getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => { isi.set(k, v); }, removeItem: (k) => { isi.delete(k); },
    };
    return { isi, pulihkan: () => { globalThis.sessionStorage = asli; } };
  };
  const bukaExpired = (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    globalThis.__uji.location = { pathname: '/login', search: '?expired=true' };
    renderDangkal(m.masuk.default, {});
    t.mock.timers.reset();
  };

  it('penanda untuk sesi lain: sesi baru yang direhidrasi sesudah muat ulang (login tab lain) tidak dikosongkan', async (t) => {
    const p = pasangPenanda();
    try {
      // Sesi A dikeluarkan paksa (401); sesudah muat ulang, penyimpanan memuat sesi B yang baru masuk di tab lain.
      m.penanda.catatSesiBerakhir(m.penjaga.identitasSesi(A));
      dispatch(m.aksi.setUser(B));
      const terkirim = await isiCache();
      bukaExpired(t);
      assert.equal(sesi().accessToken, B.accessToken, 'sesi B tetap');
      assert.equal(queryClient.getQueryCache().getAll().length, 1, 'cache sesi B tidak dibuang');
      assert.equal(p.isi.size, 0, 'penanda dihapus sesudah dipakai');
      assert.deepEqual(terkirim, []);
    } finally {
      p.pulihkan();
    }
  });

  it('penanda untuk sesi yang sama: sesi yang dikeluarkan paksa dikosongkan seperti semula', async (t) => {
    const p = pasangPenanda();
    try {
      dispatch(m.aksi.setUser(A));
      m.penanda.catatSesiBerakhir(m.penjaga.identitasSesi(sesi()));
      const terkirim = await isiCache();
      bukaExpired(t);
      assert.equal(sesi().accessToken, null);
      await cacheKosong(terkirim);
    } finally {
      p.pulihkan();
    }
  });

  it('bolehKosongkanSesiBerakhir: tanpa penanda atau tanpa sesi selalu boleh; sesi lain tidak; sidik tidak memuat token', () => {
    const p = pasangPenanda();
    try {
      const { penanda, penjaga } = m;
      const idA = penjaga.identitasSesi(A);
      const idB = penjaga.identitasSesi(B);
      assert.equal(penanda.bolehKosongkanSesiBerakhir(idA), true);
      penanda.catatSesiBerakhir(idA);
      assert.equal(penanda.bolehKosongkanSesiBerakhir(null), true);
      assert.equal(penanda.bolehKosongkanSesiBerakhir(idA), true);
      assert.equal(penanda.bolehKosongkanSesiBerakhir(idB), false);
      assert.doesNotMatch([...p.isi.values()].join(''), new RegExp(A.accessToken.slice(2, 12)));
      penanda.hapusPenandaSesiBerakhir();
      assert.equal(penanda.bolehKosongkanSesiBerakhir(idB), true);
    } finally {
      p.pulihkan();
    }
  });

  it('forceLogout memeriksa kepemilikan SEBELUM clearUser dan tidak ke ?expired bila kunci sesi milik sesi lain', () => {
    const sumber = readFileSync(new URL('./axiosInstance.js', import.meta.url), 'utf8');
    const awal = sumber.indexOf('const forceLogout');
    const blok = sumber.slice(awal, sumber.indexOf('const getAccessToken'));
    assert.ok(blok.indexOf('bolehMenghapus') < blok.indexOf('store.dispatch(clearUser())'));
    assert.match(blok, /catatSesiBerakhir\(identitasSesi\(store\.getState\(\)\.user\)\)/);
    assert.match(blok, /if \(!milikTab\) \{\s*window\.location\.reload\(\);\s*return;\s*\}[\s\S]*\/login\?expired=true/);
  });

  it('useLogout tidak menghapus seluruh localStorage tanpa memeriksa kepemilikan', () => {
    const sumber = readFileSync(new URL('../hooks/useLogout.js', import.meta.url), 'utf8');
    assert.match(sumber, /bersihkanPenyimpananBilaMilik\(penyimpananSinkron, kepemilikanSesi\)/);
    assert.doesNotMatch(sumber, /localStorage\.clear\(\)/);
  });
});

describe('useLogout saat DELETE /logout lambat', () => {
  const mulaiKeluar = async () => {
    dispatch(m.aksi.setUser(A));
    let lepaskan;
    const tahan = new Promise((resolve) => { lepaskan = resolve; });
    jawab = async (config) => (config.url === '/api/v1/logout' ? tahan : {});
    let keluar;
    renderDangkal(() => { keluar = m.keluar.default(); return null; });
    const terkirim = await isiCache();
    const selesai = keluar();
    await giliran();
    return { selesai, lepaskan, terkirim };
  };

  it('sesi lokal dan cache sudah kosong selagi server belum menjawab', async () => {
    const { selesai, lepaskan, terkirim } = await mulaiKeluar();
    assert.equal(sesi().accessToken, null);
    assert.deepEqual(navigasi, [['/login', { replace: true }]]);
    await cacheKosong(terkirim);
    // Permintaan baru selagi menunggu tidak membawa token akun lama.
    await m.http.default.post('/api/v1/admin-sekolah/ekskul', {});
    assert.equal(kiriman.at(-1).auth, null);
    lepaskan({});
    await selesai;
  });

  it('DELETE /logout tetap membawa token dan id perangkat akun yang keluar', async () => {
    const { selesai, lepaskan } = await mulaiKeluar();
    assert.deepEqual(kiriman, [{ url: '/api/v1/logout', auth: `Bearer ${A.accessToken}`, perangkat: 'perangkat-1' }]);
    lepaskan({});
    await selesai;
  });

  it('akun berikutnya yang sudah masuk tidak diusik oleh jawaban keluar yang terlambat', async () => {
    const { selesai, lepaskan } = await mulaiKeluar();
    dispatch(m.aksi.setUser(B));
    queryClient.setQueryData(['milik-b'], 'B');
    lepaskan(Object.assign(new Error('401'), { response: { status: 401, data: {} } }));
    await selesai;
    assert.equal(sesi().accessToken, B.accessToken);
    assert.equal(queryClient.getQueryData(['milik-b']), 'B');
    assert.equal(navigasi.length, 1);
  });
});
