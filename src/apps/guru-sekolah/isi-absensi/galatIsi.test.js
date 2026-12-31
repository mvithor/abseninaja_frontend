import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { absensiTanpaAkses, jadwalHilang, uraiGalat } from './galatIsi.js';

const g = (status, data, headers = {}) => Object.assign(new Error('x'), { response: { status, data, headers } });

describe('uraiGalat', () => {
  it('pesan server dipakai apa adanya untuk penolakan yang dikenal', () => {
    for (const [data, jenis] of [
      [{ kode: 'DI_LUAR_JAM_MENGAJAR', message: 'Pengisian hanya bisa pukul 07.10 sampai 08.50.' }, 'ditolak'],
      [{ kode: 'JAM_BUKAN_KBM', message: 'Jam ini bukan jam KBM.' }, 'ditolak'],
      [{ message: 'Tidak bisa mengisi absensi siswa: status kehadiran guru sudah Izin/Sakit.' }, 'ditolak'],
      [{ message: 'Semester ini sudah dikunci, jurnal tidak bisa diubah' }, 'ditolak'],
    ]) {
      const h = uraiGalat(g(409, data));
      assert.equal(h.jenis, jenis);
      assert.equal(h.pesan, data.message.replace('siswa', 'murid'));
    }
  });

  it('sudah berbeda membawa konflik; jurnal sudah ada; roster berubah', () => {
    assert.deepEqual(uraiGalat(g(409, { kode: 'ABSENSI_SUDAH_BERBEDA', message: 'm', konflik: [1] })).konflik, [1]);
    assert.equal(uraiGalat(g(409, { message: 'Jurnal untuk sesi ini sudah diisi' })).jenis, 'jurnal_ada');
    assert.equal(uraiGalat(g(409, { kode: 'SISWA_TIDAK_AKTIF' })).jenis, 'roster_berubah');
  });

  it('429 membawa jeda, bawaan 5 detik', () => {
    assert.equal(uraiGalat(g(429, { message: 'Sibuk' }, { 'retry-after': '7' })).detik, 7);
    assert.equal(uraiGalat(g(429, { message: 'Sibuk' })).detik, 5);
  });

  it('404 tanpa kode yang dikenal: rute belum ada; 404 berpesan: pesan server', () => {
    assert.equal(uraiGalat(g(404, { error: 'Endpoint not found' })).jenis, 'belum_ada');
    assert.equal(uraiGalat(g(404, '<html>')).jenis, 'belum_ada');
    assert.equal(uraiGalat(g(404, { message: 'Jadwal pelajaran tidak ditemukan' })).jenis, 'ditolak');
  });

  it('404 di luar semester aktif dikenali dari kode, atau dari teks bila kodenya tidak ada; bukan jadwal yang dicabut', () => {
    for (const data of [
      { kode: 'JADWAL_BUKAN_SEMESTER_AKTIF', message: 'Jadwal pelajaran tidak ditemukan' },
      { message: 'Jadwal pelajaran tidak ditemukan pada semester aktif' },
    ]) {
      const galat = g(404, data);
      assert.equal(uraiGalat(galat).pesan, 'Jadwal ini tidak berada di semester aktif, jadi isian tidak dapat disimpan. Isian masih ada di layar.');
      assert.equal(jadwalHilang(galat), false);
      assert.equal(absensiTanpaAkses(galat), false);
    }
    assert.equal(jadwalHilang(g(404, { message: 'Jadwal pelajaran tidak ditemukan' })), true);
  });

  it('403, 5xx, dan putus jaringan tidak menampilkan teks mentah', () => {
    assert.equal(uraiGalat(g(403, { msg: 'Anda tidak memiliki akses ke fitur ini' })).pesan, 'Akun ini tidak memiliki akses ke fitur ini.');
    assert.doesNotMatch(uraiGalat(g(500, { message: 'Internal Server Error' })).pesan, /Internal/);
    assert.equal(uraiGalat(new Error('Network Error')).jenis, 'jaringan');
  });
});
