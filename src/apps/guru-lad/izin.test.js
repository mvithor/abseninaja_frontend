import test from 'node:test';
import assert from 'node:assert/strict';
import {
  akunSekolah, bolehBuatKelas, bolehHapusKelas, bolehKelolaMurid, bolehKelolaMuridKelas, ditolakKarenaDikelola,
} from './izin.js';

const SEKOLAH = { buat_kelas: false, kelola_murid: false };
const MANDIRI = { buat_kelas: true, kelola_murid: true };

test('tombol disembunyikan hanya bila izin bernilai false; bidang tidak ada berarti boleh', () => {
  for (const izin of [undefined, null, {}, MANDIRI, { kelola_murid: false }, { buat_kelas: null }, { buat_kelas: 0 }]) {
    assert.equal(bolehBuatKelas(izin), true, JSON.stringify(izin));
  }
  for (const izin of [undefined, null, {}, MANDIRI, { buat_kelas: false }]) {
    assert.equal(bolehKelolaMurid(izin), true, JSON.stringify(izin));
  }
  assert.equal(bolehBuatKelas(SEKOLAH), false);
  assert.equal(bolehKelolaMurid(SEKOLAH), false);
});

test('akun sekolah dikenali dari izin yang bernilai false, bukan dari ketiadaannya', () => {
  assert.equal(akunSekolah(SEKOLAH), true);
  assert.equal(akunSekolah({ buat_kelas: false }), true);
  assert.equal(akunSekolah(MANDIRI), false);
  assert.equal(akunSekolah(undefined), false);
  assert.equal(akunSekolah({}), false);
});

test('tombol murid: izin, kunci.murid, dan jenis NYATA harus lolos semua', () => {
  const nyata = { jenis: 'NYATA', kunci: { murid: false } };
  assert.equal(bolehKelolaMuridKelas(MANDIRI, nyata), true);
  assert.equal(bolehKelolaMuridKelas(undefined, { jenis: 'NYATA' }), true, 'backend lama: tanpa izin dan tanpa kunci');
  assert.equal(bolehKelolaMuridKelas(SEKOLAH, nyata), false);
  assert.equal(bolehKelolaMuridKelas(MANDIRI, { jenis: 'NYATA', kunci: { murid: true } }), false);
  assert.equal(bolehKelolaMuridKelas(MANDIRI, { jenis: 'KASUS', kunci: { murid: false } }), false);
});

test('hapus kelas: hanya kelas yang identitasnya terkunci (tersambung atau semester lama) yang tidak dapat dihapus', () => {
  assert.equal(bolehHapusKelas({ kunci: { identitas: true } }), false);
  assert.equal(bolehHapusKelas({ sumber: 'ABSENIN', kunci: { identitas: false } }), true, 'kelas terputus');
  assert.equal(bolehHapusKelas({ sumber: 'LAD' }), true, 'backend lama tanpa kunci');
  assert.equal(bolehHapusKelas({ sumber: 'ABSENIN' }), true, 'kunci diikuti, sumber tidak ditebak');
});

test('403 DIKELOLA_ABSENINAJA dikenali dari status dan kode, bukan dari teks', () => {
  const galat = (status, data) => ({ response: { status, data } });
  assert.equal(ditolakKarenaDikelola(galat(403, { kode: 'DIKELOLA_ABSENINAJA', msg: 'x' })), true);
  assert.equal(ditolakKarenaDikelola(galat(403, { msg: 'Akses ditolak' })), false);
  assert.equal(ditolakKarenaDikelola(galat(409, { kode: 'DIKELOLA_ABSENINAJA' })), false);
  assert.equal(ditolakKarenaDikelola(new Error('Network Error')), false);
});
