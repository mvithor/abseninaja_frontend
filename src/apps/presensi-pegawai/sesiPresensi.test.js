import { Buffer } from 'node:buffer';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  adalahJalurPresensi, jalurKonteks, jalurLogout, klaimAksesPresensi, sesiPresensiSaja,
} from './sesiPresensi.js';

const b64 = (objek) => Buffer.from(JSON.stringify(objek)).toString('base64url');
const token = (klaim) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(klaim)}.tanda`;

describe('sesi terbatas presensi', () => {
  it('klaim aksesPresensiWeb SAJA mengalihkan konteks dan logout ke jalur presensi', () => {
    const saja = token({ userId: 1, aksesPresensiWeb: 'SAJA' });
    assert.equal(sesiPresensiSaja(saja), true);
    assert.equal(jalurLogout(saja), '/api/v1/presensi-pegawai/logout');
    assert.equal(jalurKonteks(saja), '/api/v1/presensi-pegawai/konteks');
  });

  it('sesi tambahan dan sesi biasa memakai logout dan konteks biasa', () => {
    for (const klaim of [{ aksesPresensiWeb: 'TAMBAHAN' }, {}, { aksesPresensiWeb: null }, { aksesPresensiWeb: 'saja' }]) {
      const t = token(klaim);
      assert.equal(sesiPresensiSaja(t), false, JSON.stringify(klaim));
      assert.equal(jalurLogout(t), '/api/v1/logout');
      assert.equal(jalurKonteks(t), '/api/v1/konteks');
    }
    assert.equal(klaimAksesPresensi(token({ aksesPresensiWeb: 'TAMBAHAN' })), 'TAMBAHAN');
  });

  it('token kosong atau rusak dibaca sebagai bukan sesi terbatas', () => {
    for (const t of [null, undefined, '', 'bukan.token', 12]) {
      assert.equal(sesiPresensiSaja(t), false);
      assert.equal(jalurLogout(t), '/api/v1/logout');
    }
  });

  it('hanya jalur di bawah /api/v1/presensi-pegawai yang dikenali', () => {
    for (const ya of [
      '/api/v1/presensi-pegawai', '/api/v1/presensi-pegawai/hari-ini', '/api/v1/presensi-pegawai/riwayat?bulan=2026-12',
      'https://api.contoh.test/api/v1/presensi-pegawai/masuk',
    ]) assert.equal(adalahJalurPresensi(ya), true, ya);
    for (const tidak of [
      '/api/v1/konteks', '/api/v1/logout', '/api/v1/notifikasi', '/api/v1/presensi-pegawaix/hari-ini',
      '/api/v1/kepala-sekolah/kehadiran-pegawai', '/x?u=/api/v1/presensi-pegawai/a', '', null,
    ]) assert.equal(adalahJalurPresensi(tidak), false, String(tidak));
  });
});
