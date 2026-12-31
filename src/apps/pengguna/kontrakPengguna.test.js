// Kontrak menu Pengguna. Aturan badan PUT disalin dari `userUpdateSchema` server
// (backend: src/controller/admin-sekolah/users-management/users-controller.js): nama 3 sampai 50, email wajib,
// password opsional, kunci lain ditolak.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN_AKUN, badanSandi, badanUbahPengguna, jalurPengguna, jalurSandiPengguna, pesanGalatSandiAkun, pesanGalatUbah,
  pesanServer, pesanSandiBerhasil,
} from './kontrakPengguna.js';

const galat = (status, data) => ({ message: `Request failed with status code ${status}`, response: { status, data } });

describe('path dan badan', () => {
  it('ubah dan atur ulang sandi memakai id akun', () => {
    assert.equal(jalurPengguna(17), '/api/v1/admin-sekolah/users/17');
    assert.equal(jalurSandiPengguna(17), '/api/v1/admin-sekolah/users/17/sandi');
  });

  it('badan ubah hanya nama dan email, tanpa kunci password', () => {
    const badan = badanUbahPengguna({ name: '  Budi Santoso ', email: ' budi@sekolah.sch.id ', password: 'x', userId: 3 });
    assert.deepEqual(badan, { name: 'Budi Santoso', email: 'budi@sekolah.sch.id' });
  });

  it('badan sandi hanya sandi_baru, tanpa dipangkas', () => {
    assert.deepEqual(badanSandi({ sandiBaru: ' Rahasia123 ', konfirmasi: ' Rahasia123 ' }), { sandi_baru: ' Rahasia123 ' });
  });
});

describe('galat server tampil apa adanya', () => {
  it('errors berupa array, msg, dan message dibaca', () => {
    assert.equal(pesanServer(galat(400, { errors: ['Nama salah', 'Email salah'] })), 'Nama salah, Email salah');
    assert.equal(pesanServer(galat(409, { kode: 'AKUN_LINTAS_SEKOLAH', msg: 'Akun lintas sekolah.' })), 'Akun lintas sekolah.');
    assert.equal(pesanServer(galat(400, { message: 'Email sudah digunakan oleh pengguna lain' })), 'Email sudah digunakan oleh pengguna lain');
    assert.equal(pesanServer(galat(400, { success: false, msg: 'Format email tidak valid' })), 'Format email tidak valid');
  });

  it('ubah pengguna: tanpa pesan server memakai kalimat klien', () => {
    assert.equal(pesanGalatUbah(galat(500, {})), PESAN_AKUN.UBAH_GAGAL);
    assert.equal(pesanGalatUbah({ message: 'Network Error' }), PESAN_AKUN.UBAH_TANPA_JAWABAN);
  });

  it('sandi: 404 tanpa msg (rute belum ada di server) diberi pesan jelas, msg tetap diutamakan', () => {
    assert.equal(pesanGalatSandiAkun(galat(404, { error: 'Endpoint not found' })), PESAN_AKUN.SANDI_BELUM_TERSEDIA);
    assert.equal(pesanGalatSandiAkun(galat(404, '<pre>Cannot POST</pre>')), PESAN_AKUN.SANDI_BELUM_TERSEDIA);
    assert.equal(pesanGalatSandiAkun(galat(404, { msg: 'User tidak ditemukan' })), 'User tidak ditemukan');
    assert.equal(pesanGalatSandiAkun(galat(400, { kode: 'PAKAI_GANTI_SANDI', msg: 'Pakai menu Ganti Password.' })), 'Pakai menu Ganti Password.');
    assert.equal(pesanGalatSandiAkun(galat(422, { kode: 'SANDI_TIDAK_MEMENUHI_SYARAT', msg: 'Sandi baru minimal 8 karakter.' })), 'Sandi baru minimal 8 karakter.');
    assert.equal(pesanGalatSandiAkun(galat(500, {})), PESAN_AKUN.SANDI_GAGAL);
    assert.equal(pesanGalatSandiAkun({ message: 'Network Error' }), PESAN_AKUN.SANDI_TANPA_JAWABAN);
  });

  it('5xx: teks server (mis. "Internal Server Error") diganti kalimat cadangan', () => {
    for (const status of [500, 502, 503]) {
      for (const data of [{ message: 'Internal Server Error' }, { msg: 'Internal Server Error' }, { errors: ['Internal Server Error'] }]) {
        assert.equal(pesanServer(galat(status, data)), '');
        assert.equal(pesanGalatUbah(galat(status, data)), PESAN_AKUN.UBAH_GAGAL);
        assert.equal(pesanGalatSandiAkun(galat(status, data)), PESAN_AKUN.SANDI_GAGAL);
      }
    }
  });

  it('kalimat menyebut keluar dari semua perangkat, tanpa "Anda" dan tanpa em dash', () => {
    const sukses = pesanSandiBerhasil('Budi');
    assert.match(sukses, /Budi/);
    assert.match(sukses, /semua perangkat/);
    for (const teks of [...Object.values(PESAN_AKUN), sukses]) {
      assert.doesNotMatch(teks, /\banda\b|—/i, teks);
    }
  });
});
