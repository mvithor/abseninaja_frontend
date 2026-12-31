import { Buffer } from 'node:buffer';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AxiosHeaders } from 'axios';
import {
  buatRequestInterceptor,
  buatResponseErrorInterceptor,
} from './axiosInterceptors.js';
import { muatModulUji } from './ujiKomponen.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
const jwtTiruan = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;

test('interceptor request tidak membawa Authorization atau forceLogout pada endpoint publik', async () => {
  let keluarDipanggil = 0;
  const interceptor = buatRequestInterceptor({
    getAccessToken: () => 'jwt-aktif-lama',
    isTokenExpired: () => true,
    forceLogout: () => { keluarDipanggil += 1; },
  });

  for (const url of [
    '/api/v1/login',
    '/api/v1/auth/ganti-sandi-awal',
    '/api/v1/aktivasi',
    '/api/v1/aktivasi/token-wali-123',
  ]) {
    const config = await interceptor({ url, headers: {} });
    assert.equal(config.headers.Authorization, undefined, url);
  }
  assert.equal(keluarDipanggil, 0);
});

test('interceptor request menyisipkan Authorization pada endpoint privat dan menolak token kedaluwarsa', async () => {
  let keluarDipanggil = 0;
  const interceptorAktif = buatRequestInterceptor({
    getAccessToken: () => 'jwt-valid',
    isTokenExpired: () => false,
    forceLogout: () => { keluarDipanggil += 1; },
  });

  const cfgPrivat = await interceptorAktif({
    url: '/api/v1/super-admin/pendaftaran/1',
    headers: {},
  });
  assert.equal(cfgPrivat.headers.Authorization, 'Bearer jwt-valid');

  // Traversal segmen titik bukan endpoint publik -> tetap diperlakukan sebagai privat
  const cfgTraversal = await interceptorAktif({
    url: '/api/v1/aktivasi/..',
    headers: {},
  });
  assert.equal(cfgTraversal.headers.Authorization, 'Bearer jwt-valid');
  assert.equal(keluarDipanggil, 0);

  const interceptorKedaluwarsa = buatRequestInterceptor({
    getAccessToken: () => 'jwt-kedaluwarsa',
    isTokenExpired: () => true,
    forceLogout: () => { keluarDipanggil += 1; },
  });

  await assert.rejects(
    () => interceptorKedaluwarsa({ url: '/api/v1/super-admin/pendaftaran/1', headers: {} }),
    /Token expired/,
  );
  assert.equal(keluarDipanggil, 1);
});

test('interceptor response tidak memicu forceLogout untuk 401 pada endpoint publik, logout, atau 401 bisnis', async () => {
  let keluarDipanggil = 0;
  const onError = buatResponseErrorInterceptor({
    forceLogout: () => { keluarDipanggil += 1; },
    logError: () => {},
  });

  const kasusAman = [
    { config: { url: '/api/v1/aktivasi/token-123' }, response: { status: 401 }, message: 'Unauthorized' },
    { config: { url: '/api/v1/aktivasi' }, response: { status: 401 }, message: 'Unauthorized' },
    { config: { url: '/api/v1/login' }, response: { status: 401 }, message: 'Unauthorized' },
    { config: { url: '/api/v1/auth/ganti-sandi-awal' }, response: { status: 401 }, message: 'Unauthorized' },
    { config: { url: '/api/v1/logout' }, response: { status: 401 }, message: 'Unauthorized' },
    { config: { url: '/api/v1/presensi-pegawai/logout' }, response: { status: 401 }, message: 'Unauthorized' },
    {
      config: { url: '/api/v1/auth/ganti-sandi' },
      response: { status: 401, data: { kode: 'SANDI_LAMA_SALAH' } },
      message: 'Unauthorized',
    },
    { config: { url: '/api/v1/super-admin/pendaftaran/1' }, response: { status: 403 }, message: 'Forbidden' },
    { config: { url: '/api/v1/super-admin/pendaftaran/1' }, response: { status: 503 }, message: 'Unavailable' },
  ];

  for (const err of kasusAman) {
    await assert.rejects(() => onError(err));
  }
  assert.equal(keluarDipanggil, 0);
});

test('interceptor response memicu forceLogout untuk 401 sesi pada endpoint privat dan traversal', async () => {
  let keluarDipanggil = 0;
  const onError = buatResponseErrorInterceptor({
    forceLogout: () => { keluarDipanggil += 1; },
    getAccessToken: () => 'jwt-aktif',
    logError: () => {},
  });

  await assert.rejects(() =>
    onError({
      config: { url: '/api/v1/super-admin/pendaftaran/1' },
      response: { status: 401 },
      message: 'Unauthorized',
    }),
  );
  assert.equal(keluarDipanggil, 1);

  await assert.rejects(() =>
    onError({
      config: { url: '/api/v1/aktivasi/%2e%2e/users' },
      response: { status: 401 },
      message: 'Unauthorized',
    }),
  );
  assert.equal(keluarDipanggil, 2);
});

test('interceptor response memicu forceLogout bila 401 memakai token aktif dan mengabaikan token lama atau saat sudah keluar', async () => {
  let tokenAktif = 'token-akun-b';
  let keluarDipanggil = 0;
  const onError = buatResponseErrorInterceptor({
    forceLogout: () => { keluarDipanggil += 1; },
    getAccessToken: () => tokenAktif,
    logError: () => {},
  });

  // 1. Token permintaan sama dengan token aktif (objek biasa: Authorization & huruf kecil) -> keluar
  const galatSama = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: { Authorization: 'Bearer token-akun-b' } },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatSama), (e) => e === galatSama);
  assert.equal(keluarDipanggil, 1);

  const galatHurufKecil = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: { authorization: 'Bearer token-akun-b' } },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatHurufKecil), (e) => e === galatHurufKecil);
  assert.equal(keluarDipanggil, 2);

  // 2. Akun A masuk menggantikan akun B -> 401 terlambat bertoken B tidak boleh keluar, galat tetap diteruskan
  tokenAktif = 'token-akun-a';
  const galatLama = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: { Authorization: 'Bearer token-akun-b' } },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatLama), (e) => e === galatLama);
  assert.equal(keluarDipanggil, 2);

  // 3. Sudah keluar (tidak ada token aktif) -> 401 terlambat tidak boleh keluar (termasuk header "Bearer null")
  tokenAktif = null;
  for (const authHeader of ['Bearer token-akun-b', 'Bearer null']) {
    const galatSudahKeluar = {
      config: { url: '/api/v1/admin-sekolah/siswa', headers: { Authorization: authHeader } },
      response: { status: 401 },
      message: 'Unauthorized',
    };
    await assert.rejects(() => onError(galatSudahKeluar), (e) => e === galatSudahKeluar);
  }
  assert.equal(keluarDipanggil, 2);

  // 4. Tanpa header Authorization -> tetap berperilaku seperti sebelumnya (keluar)
  const galatTanpaHeader = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: {} },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatTanpaHeader), (e) => e === galatTanpaHeader);
  assert.equal(keluarDipanggil, 3);
});

test('interceptor response membaca header Authorization dari AxiosHeaders', async () => {
  let tokenAktif = 'token-akun-a';
  let keluarDipanggil = 0;
  const onError = buatResponseErrorInterceptor({
    forceLogout: () => { keluarDipanggil += 1; },
    getAccessToken: () => tokenAktif,
    logError: () => {},
  });

  // AxiosHeaders dengan token lama -> tidak keluar
  const headersLama = new AxiosHeaders({ Authorization: 'Bearer token-akun-b' });
  const galatLama = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: headersLama },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatLama), (e) => e === galatLama);
  assert.equal(keluarDipanggil, 0);

  // AxiosHeaders dengan token aktif -> keluar
  const headersAktif = new AxiosHeaders();
  headersAktif.set('authorization', 'Bearer token-akun-a');
  const galatAktif = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: headersAktif },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatAktif), (e) => e === galatAktif);
  assert.equal(keluarDipanggil, 1);

  // AxiosHeaders saat sudah keluar -> tidak keluar
  tokenAktif = '';
  const galatSudahKeluar = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: new AxiosHeaders({ Authorization: 'Bearer token-akun-a' }) },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatSudahKeluar), (e) => e === galatSudahKeluar);
  assert.equal(keluarDipanggil, 1);

  // AxiosHeaders tanpa Authorization -> keluar
  const galatKosong = {
    config: { url: '/api/v1/admin-sekolah/siswa', headers: new AxiosHeaders() },
    response: { status: 401 },
    message: 'Unauthorized',
  };
  await assert.rejects(() => onError(galatKosong), (e) => e === galatKosong);
  assert.equal(keluarDipanggil, 2);
});

test('axiosInstance menyambungkan getAccessToken ke interceptor response sehingga 401 terlambat tidak menendang sesi baru', async (t) => {
  t.mock.method(console, 'error', () => {});
  const windowSebelumnya = globalThis.window;
  const ujiSebelumnya = globalThis.__uji;
  t.after(() => {
    globalThis.window = windowSebelumnya;
    globalThis.__uji = ujiSebelumnya;
  });

  const tokenB = jwtTiruan({ userId: 2, name: 'Admin B', role: 'admin sekolah', exp: 4102444800 });
  const tokenA = jwtTiruan({ userId: 1, name: 'Admin A', role: 'admin sekolah', exp: 4102444800 });
  const aksiRedux = [];

  globalThis.window = { location: { pathname: '/dashboard/admin-sekolah', href: '' } };
  globalThis.__uji = {
    state: { user: { accessToken: tokenB } },
    dispatch: (aksi) => aksiRedux.push(aksi),
  };

  const { http } = await muatModulUji(
    { http: 'src/utils/axiosInstance.js' },
    {
      tiruan: {
        '(^|/)store/Store$': `
          export const store = { getState: () => globalThis.__uji.state, dispatch: (a) => globalThis.__uji.dispatch(a) };
          export const persistor = { purge: async () => {} };
        `,
      },
    },
  );
  const axiosInstance = http.default;

  // Permintaan dimulai oleh akun B, lalu akun B keluar sebelum 401 tiba -> tidak forceLogout
  await assert.rejects(
    axiosInstance.get('/api/v1/admin-sekolah/siswa', {
      adapter: async (config) => {
        globalThis.__uji.state = { user: { accessToken: null } };
        throw Object.assign(new Error('Unauthorized'), { config, response: { status: 401, data: {} } });
      },
    }),
  );
  assert.equal(aksiRedux.length, 0);
  assert.equal(globalThis.window.location.href, '');

  // Permintaan dimulai oleh akun B, lalu akun A masuk sebelum 401 tiba -> tidak forceLogout
  globalThis.__uji.state = { user: { accessToken: tokenB } };
  await assert.rejects(
    axiosInstance.get('/api/v1/admin-sekolah/siswa', {
      adapter: async (config) => {
        globalThis.__uji.state = { user: { accessToken: tokenA } };
        throw Object.assign(new Error('Unauthorized'), { config, response: { status: 401, data: {} } });
      },
    }),
  );
  assert.equal(aksiRedux.length, 0);
  assert.equal(globalThis.window.location.href, '');

  // Permintaan milik akun A yang masih aktif mendapat 401 -> forceLogout terpanggil
  globalThis.__uji.state = { user: { accessToken: tokenA } };
  await assert.rejects(
    axiosInstance.get('/api/v1/admin-sekolah/siswa', {
      adapter: async (config) => {
        throw Object.assign(new Error('Unauthorized'), { config, response: { status: 401, data: {} } });
      },
    }),
  );
  assert.ok(aksiRedux.some((a) => a.type === 'user/clearUser'));
  assert.equal(globalThis.window.location.href, '/login?expired=true');
});

test('axiosInstance menyambungkan pabrik interceptor request dan response', () => {
  const sumber = baca('./axiosInstance.js');
  assert.match(sumber, /interceptors\.request\.use\(\s*buatRequestInterceptor\(/);
  assert.match(
    sumber,
    /interceptors\.response\.use\(\s*\(response\)\s*=>\s*response,\s*buatResponseErrorInterceptor\(\{[^}]*getAccessToken/,
  );
});

// Permintaan yang terikat sesi (`sesiMasihSama`, dipasang `kirimUnggah`) ditolak pada langkah yang sama dengan
// penempelan token. Perilaku lain interceptor tidak berubah.
const pasangPencegat = ({ token = 'token-aktif', kedaluwarsa = false } = {}) => {
  const catatan = { keluarPaksa: 0 };
  const pencegat = buatRequestInterceptor({
    getAccessToken: () => token,
    isTokenExpired: () => kedaluwarsa,
    forceLogout: () => { catatan.keluarPaksa += 1; },
  });
  return { catatan, pencegat };
};

test('permintaan terikat sesi yang sudah berganti ditolak tanpa token dan tanpa keluar paksa', async () => {
  for (const kedaluwarsa of [false, true]) {
    const { catatan, pencegat } = pasangPencegat({ kedaluwarsa });
    const config = { url: '/api/v1/admin-sekolah/ekskul', headers: {}, sesiMasihSama: () => false };
    await assert.rejects(async () => pencegat(config), { code: 'ERR_CANCELED', tanpaKirim: true });
    assert.deepEqual(config.headers, {});
    assert.equal(catatan.keluarPaksa, 0);
  }
});

test('permintaan terikat sesi yang masih sama diperlakukan seperti biasa, termasuk token habis', async () => {
  const sama = () => true;
  const { pencegat } = pasangPencegat();
  const hasil = pencegat({ url: '/api/v1/admin-sekolah/ekskul', headers: {}, sesiMasihSama: sama });
  assert.equal(hasil.headers.Authorization, 'Bearer token-aktif');

  const habis = pasangPencegat({ kedaluwarsa: true });
  await assert.rejects(
    async () => habis.pencegat({ url: '/api/v1/admin-sekolah/ekskul', headers: {}, sesiMasihSama: sama }),
    { message: 'Token expired' },
  );
  assert.equal(habis.catatan.keluarPaksa, 1);
});

test('endpoint publik dan permintaan keluar tidak terpengaruh ikatan sesi', () => {
  const { pencegat } = pasangPencegat();
  const publik = pencegat({ url: '/api/v1/login', headers: {}, sesiMasihSama: () => false });
  assert.deepEqual(publik.headers, {});
  const keluar = pencegat({ url: '/api/v1/logout', headers: {} });
  assert.equal(keluar.headers.Authorization, 'Bearer token-aktif');
});

test('logout sesi presensi terbatas dikenali sebagai logout, rute presensi lain tetap memicu forceLogout pada 401', async () => {
  let keluarDipanggil = 0;
  const onError = buatResponseErrorInterceptor({
    forceLogout: () => { keluarDipanggil += 1; },
    getAccessToken: () => 'jwt-aktif',
    logError: () => {},
  });
  await assert.rejects(() => onError({
    config: { url: '/api/v1/presensi-pegawai/logout', headers: { Authorization: 'Bearer jwt-aktif' } },
    response: { status: 401 }, message: 'Unauthorized',
  }));
  assert.equal(keluarDipanggil, 0);
  // kontrol positif: 401 pada rute presensi biasa tetap mengakhiri sesi
  await assert.rejects(() => onError({
    config: { url: '/api/v1/presensi-pegawai/hari-ini', headers: { Authorization: 'Bearer jwt-aktif' } },
    response: { status: 401 }, message: 'Unauthorized',
  }));
  assert.equal(keluarDipanggil, 1);
});
