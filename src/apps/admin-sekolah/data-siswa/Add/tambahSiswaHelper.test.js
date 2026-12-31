import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KEADAAN_AWAL_FORM_TAMBAH_SISWA,
  OPSI_MUTASI_TAMBAH_SISWA,
  PESAN_TAMBAH_SISWA_TIDAK_PASTI,
  bacaGalatTambahSiswa,
  bangunPayloadTambahSiswa,
} from './tambahSiswaHelper.js';

process.env.TZ = 'Asia/Jakarta';

test('KEADAAN_AWAL_FORM_TAMBAH_SISWA tidak memiliki nilai null pada isian input teks (temuan W-5)', () => {
  for (const kunci of ['name', 'email', 'password', 'kelas_id', 'nis']) {
    assert.equal(typeof KEADAAN_AWAL_FORM_TAMBAH_SISWA[kunci], 'string', `${kunci} harus bertipe string`);
    assert.notEqual(KEADAAN_AWAL_FORM_TAMBAH_SISWA[kunci], null, `${kunci} tidak boleh null`);
  }
  assert.equal(KEADAAN_AWAL_FORM_TAMBAH_SISWA.tanggal_lahir, null);
});

test('bangunPayloadTambahSiswa mengonversi nis kosong ke null dan kelas_id ke angka', () => {
  const payload = bangunPayloadTambahSiswa({
    name: '  Siti Rahma  ',
    email: ' siti@gmail.com ',
    password: 'rahasia123',
    kelas_id: '4',
    nis: '   ',
    tanggal_lahir: null,
  });
  assert.deepEqual(payload, {
    name: 'Siti Rahma',
    email: 'siti@gmail.com',
    password: 'rahasia123',
    kelas_id: 4,
    nis: null,
  });
  assert.equal('tanggal_lahir' in payload, false);

  const tanggal = new Date(2010, 4, 12);
  const denganTanggal = bangunPayloadTambahSiswa({
    name: 'Budi',
    email: 'budi@gmail.com',
    password: 'rahasia123',
    kelas_id: 2,
    nis: '0012345678',
    tanggal_lahir: tanggal,
  });
  assert.equal(denganTanggal.nis, '0012345678');
  assert.equal(denganTanggal.tanggal_lahir, '2010-05-12');
});

test('bangunPayloadTambahSiswa tidak menyertakan tanggal lahir yang belum lengkap', () => {
  const payload = bangunPayloadTambahSiswa({ tanggal_lahir: new Date(NaN) });
  assert.equal('tanggal_lahir' in payload, false);
});

test('bacaGalatTambahSiswa menangani errors[], msg, message, dan putus jaringan', () => {
  assert.equal(OPSI_MUTASI_TAMBAH_SISWA.networkMode, 'always');

  const putus = bacaGalatTambahSiswa(new Error('Network Error'));
  assert.equal(putus.hasilTidakPasti, true);
  assert.equal(putus.pesan, PESAN_TAMBAH_SISWA_TIDAK_PASTI);

  const validasi = bacaGalatTambahSiswa({
    response: { status: 400, data: { errors: ['NISN harus terdiri dari 10 angka'] } },
  });
  assert.equal(validasi.pesan, 'NISN harus terdiri dari 10 angka');

  const msg = bacaGalatTambahSiswa({
    response: { status: 409, data: { msg: 'Email sudah digunakan.' } },
  });
  assert.equal(msg.pesan, 'Email sudah digunakan.');
});
