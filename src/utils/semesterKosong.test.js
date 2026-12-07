import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KODE_SEMESTER_KOSONG,
  PESAN_SEMESTER_KOSONG,
  RUTE_SEMESTER_AJARAN,
  adalahTanpaSemesterAktif,
  keteranganSemesterKosong,
  ulangKueri,
} from './semesterKosong.js';

const galatHttp = (status, data) => ({ response: { status, data } });
const badan = { message: 'Semester aktif belum diatur.', msg: 'Semester aktif belum diatur.', kode: KODE_SEMESTER_KOSONG };

test('adalahTanpaSemesterAktif: 400 dengan kode SEMESTER_AKTIF_BELUM_DIATUR', () => {
  assert.equal(KODE_SEMESTER_KOSONG, 'SEMESTER_AKTIF_BELUM_DIATUR');
  assert.equal(adalahTanpaSemesterAktif(galatHttp(400, badan)), true);
});

test('adalahTanpaSemesterAktif: 400 tanpa kode atau dengan kode lain bukan, walau pesannya sama', () => {
  assert.equal(adalahTanpaSemesterAktif(galatHttp(400, { msg: 'Semester aktif belum diatur.' })), false);
  assert.equal(adalahTanpaSemesterAktif(galatHttp(400, { ...badan, kode: 'VALIDASI' })), false);
  assert.equal(adalahTanpaSemesterAktif(galatHttp(400, null)), false);
});

test('adalahTanpaSemesterAktif: status lain dengan kode yang sama bukan', () => {
  assert.equal(adalahTanpaSemesterAktif(galatHttp(409, badan)), false);
  assert.equal(adalahTanpaSemesterAktif(galatHttp(500, badan)), false);
  assert.equal(adalahTanpaSemesterAktif(galatHttp(200, badan)), false);
});

test('adalahTanpaSemesterAktif: galat jaringan, kosong, atau bukan objek bukan', () => {
  assert.equal(adalahTanpaSemesterAktif(new Error('Network Error')), false);
  assert.equal(adalahTanpaSemesterAktif({ code: 'ERR_NETWORK', request: {} }), false);
  assert.equal(adalahTanpaSemesterAktif(null), false);
  assert.equal(adalahTanpaSemesterAktif(undefined), false);
  assert.equal(adalahTanpaSemesterAktif('SEMESTER_AKTIF_BELUM_DIATUR'), false);
});

test('keteranganSemesterKosong: admin diarahkan ke menu, guru dan kepala jurusan menunggu admin, tanpa "Anda"', () => {
  assert.equal(PESAN_SEMESTER_KOSONG, 'Semester aktif belum diatur.');
  assert.equal(RUTE_SEMESTER_AJARAN, '/dashboard/admin-sekolah/semester-ajaran');
  assert.equal(keteranganSemesterKosong('admin'), 'Aktifkan semester di menu Semester dan Tahun Ajaran.');
  const tunggu = 'Data muncul setelah admin sekolah mengaktifkan semester.';
  assert.equal(keteranganSemesterKosong('guru'), tunggu);
  assert.equal(keteranganSemesterKosong('kepala-jurusan'), tunggu);
  assert.equal(keteranganSemesterKosong(undefined), tunggu);
  for (const teks of [PESAN_SEMESTER_KOSONG, keteranganSemesterKosong('admin'), tunggu]) {
    assert.doesNotMatch(teks, /\bAnda\b/i);
  }
});

test('ulangKueri: kode semester kosong tidak diulang, galat lain tetap diulang sampai 3 kali', () => {
  assert.equal(ulangKueri(0, galatHttp(400, badan)), false);
  assert.equal(ulangKueri(0, galatHttp(500, {})), true);
  assert.equal(ulangKueri(2, new Error('Network Error')), true);
  assert.equal(ulangKueri(3, new Error('Network Error')), false);
  assert.equal(ulangKueri(0, galatHttp(400, { msg: 'lain' })), true);
});

test('form unggah (tulis): galat semester kosong tampil dengan pesan yang sama, tidak diulang otomatis', async () => {
  const { ekstrakInfoGalatUnggah } = await import('./galatUnggah.js');
  const info = ekstrakInfoGalatUnggah({ response: { status: 400, data: badan, headers: {} } });
  assert.equal(info.pesan, PESAN_SEMESTER_KOSONG);
  assert.equal(info.ulangOtomatis, false);
  assert.equal(info.hasilTidakPasti, false);
});
