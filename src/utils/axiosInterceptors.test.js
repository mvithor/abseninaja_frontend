import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  buatRequestInterceptor,
  buatResponseErrorInterceptor,
} from './axiosInterceptors.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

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

test('axiosInstance menyambungkan pabrik interceptor request dan response', () => {
  const sumber = baca('./axiosInstance.js');
  assert.match(sumber, /interceptors\.request\.use\(\s*buatRequestInterceptor\(/);
  assert.match(sumber, /interceptors\.response\.use\(\s*\(response\)\s*=>\s*response,\s*buatResponseErrorInterceptor\(/);
});
