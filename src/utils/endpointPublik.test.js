import test from 'node:test';
import assert from 'node:assert/strict';
import { PUBLIC_AUTH_ENDPOINTS, isPublicAuthRequest } from './endpointPublik.js';

test('isPublicAuthRequest mengenali endpoint login, ganti-sandi-awal, dan aktivasi', () => {
  assert.ok(PUBLIC_AUTH_ENDPOINTS.includes('/api/v1/aktivasi'));

  for (const url of [
    '/api/v1/login',
    '/api/v1/auth/ganti-sandi-awal',
    '/api/v1/aktivasi',
    '/api/v1/aktivasi/token-abc-123',
    '/api/v1/aktivasi/token-abc-123?from=wa',
    'https://api.abseninaja.com/api/v1/aktivasi',
    'https://api.abseninaja.com/api/v1/aktivasi/token-abc-123?x=1',
  ]) {
    assert.equal(isPublicAuthRequest(url), true, url);
  }
});

test('isPublicAuthRequest tidak meloloskan endpoint lain yang mengandung substring serupa', () => {
  for (const url of [
    '/api/v1/aktivasi-akun',
    '/api/v1/aktivasi_wali',
    '/api/v1/admin-sekolah/aktivasi',
    '/api/v1/admin-sekolah/semester-ajaran/1/aktivasi',
    '/api/v1/admin-sekolah/wali-siswa/1/aktivasi',
    '/api/v1/login-history',
    '/api/v1/auth/ganti-sandi-awal-admin',
    '/api/v1/logout',
    '/api/v1/super-admin/approved/admin-sekolah',
    '',
    null,
    undefined,
  ]) {
    assert.equal(isPublicAuthRequest(url), false, String(url));
  }
});
