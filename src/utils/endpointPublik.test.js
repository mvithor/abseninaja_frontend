import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PUBLIC_AUTH_ENDPOINTS,
  isPublicAuthRequest,
  mengandungSegmenTitik,
} from './endpointPublik.js';

test('isPublicAuthRequest mengenali endpoint login, ganti-sandi-awal, dan aktivasi', () => {
  assert.ok(PUBLIC_AUTH_ENDPOINTS.includes('/api/v1/aktivasi'));

  for (const url of [
    '/api/v1/login',
    '/api/v1/auth/ganti-sandi-awal',
    '/api/v1/aktivasi',
    '/api/v1/aktivasi/token-abc-123',
    '/api/v1/aktivasi/token.v1',
    '/api/v1/aktivasi/token%20aman',
    '/api/v1/aktivasi/token-abc-123?from=wa',
    'https://api.abseninaja.com/api/v1/aktivasi',
    'https://api.abseninaja.com/api/v1/aktivasi/token-abc-123?x=1',
  ]) {
    assert.equal(isPublicAuthRequest(url), true, url);
  }
});

test('isPublicAuthRequest menolak pathname yang memuat segmen titik mentah maupun tersandi', () => {
  for (const url of [
    '/api/v1/aktivasi/.',
    '/api/v1/aktivasi/..',
    '/api/v1/aktivasi/../super-admin/pendaftaran',
    '/api/v1/aktivasi/token/..',
    '/api/v1/aktivasi/./token',
    '/api/v1/aktivasi/%2e',
    '/api/v1/aktivasi/%2E',
    '/api/v1/aktivasi/%2e%2e',
    '/api/v1/aktivasi/%2E%2E',
    '/api/v1/aktivasi/.%2e',
    '/api/v1/aktivasi/%2e.',
    '/api/v1/aktivasi/%2e%2e/users',
    '/api/v1/aktivasi/%252e%252e/users',
    '/api/v1/aktivasi/abc%2f..%2fadmin',
    'https://api.abseninaja.com/api/v1/aktivasi/token/..',
    'https://api.abseninaja.com/api/v1/aktivasi/%2e%2e/users',
    '/api/v1/aktivasi/abc%ZZ',
  ]) {
    assert.equal(isPublicAuthRequest(url), false, url);
  }

  assert.equal(mengandungSegmenTitik('/api/v1/aktivasi/token.v1'), false);
  assert.equal(mengandungSegmenTitik('/api/v1/aktivasi/%2e'), true);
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
