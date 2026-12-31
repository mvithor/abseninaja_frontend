// Keputusan izin (tulis) yang dijawab 400 SEMESTER_AKTIF_BELUM_DIATUR: pesan galatnya sama dengan keadaan kosong.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analisisGalatKeputusan, PESAN_IZIN_GAGAL } from './useKeputusanIzin.js';
import { KODE_SEMESTER_KOSONG, PESAN_SEMESTER_KOSONG } from '../utils/semesterKosong.js';

const galatHttp = (status, data) => ({ response: { status, data, headers: {} } });

test('analisisGalatKeputusan: semester kosong ditolak dengan pesan semester, termasuk tanpa msg', () => {
  for (const data of [
    { message: 'Semester aktif belum diatur.', msg: 'Semester aktif belum diatur.', kode: KODE_SEMESTER_KOSONG },
    { message: 'Semester aktif belum diatur.', kode: KODE_SEMESTER_KOSONG },
    { kode: KODE_SEMESTER_KOSONG },
  ]) {
    assert.deepEqual(analisisGalatKeputusan(galatHttp(400, data)), { jenis: 'ditolak', teks: PESAN_SEMESTER_KOSONG });
  }
});

test('analisisGalatKeputusan: 400 lain tetap memakai pesan server atau pesan bawaan', () => {
  assert.deepEqual(analisisGalatKeputusan(galatHttp(400, { msg: 'Status tidak valid' })), { jenis: 'ditolak', teks: 'Status tidak valid' });
  assert.deepEqual(analisisGalatKeputusan(galatHttp(409, { kode: KODE_SEMESTER_KOSONG })), { jenis: 'ditolak', teks: PESAN_IZIN_GAGAL });
});
