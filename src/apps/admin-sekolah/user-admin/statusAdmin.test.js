import test from 'node:test';
import assert from 'node:assert/strict';
import {
  KODE_GALAT_STATUS_ADMIN,
  OPSI_MUTASI_STATUS_ADMIN,
  PESAN_HASIL_TIDAK_PASTI,
  bacaGalatStatusAdmin,
  bacaHasilStatusAdmin,
  buatPermintaanStatusAdmin,
  infoStatusAkunAdmin,
  kontenDialogStatusAdmin,
  punyaStatusAkun,
} from './statusAdmin.js';

test('punyaStatusAkun mendeteksi backend baru vs backend lama', () => {
  assert.equal(punyaStatusAkun([]), false);
  assert.equal(punyaStatusAkun(null), false);
  assert.equal(punyaStatusAkun([{ user_id: 1, name: 'A' }]), false);
  assert.equal(punyaStatusAkun([{ user_id: 1, status_akun: null }]), false);
  assert.equal(punyaStatusAkun([{ user_id: 1, status_akun: 'aktif' }]), true);
  assert.equal(punyaStatusAkun([{ user_id: 1, status_akun: 'nonaktif' }]), true);
});

test('infoStatusAkunAdmin memetakan aktif, nonaktif, anonim, dan kosong', () => {
  const aktif = infoStatusAkunAdmin('aktif');
  assert.equal(aktif.label, 'Aktif');
  assert.equal(aktif.aksi, 'nonaktifkan');

  const nonaktif = infoStatusAkunAdmin('nonaktif');
  assert.equal(nonaktif.label, 'Nonaktif');
  assert.equal(nonaktif.aksi, 'aktifkan');

  const anonim = infoStatusAkunAdmin('anonim');
  assert.equal(anonim.label, 'Anonim');
  assert.equal(anonim.aksi, null);

  const kosong = infoStatusAkunAdmin(null);
  assert.equal(kosong.label, '-');
  assert.equal(kosong.aksi, null);
});

test('buatPermintaanStatusAdmin membentuk URL prefiks backend persis dengan badan kosong', () => {
  assert.deepEqual(buatPermintaanStatusAdmin({ userId: 42, aksi: 'nonaktifkan' }), {
    url: '/api/v1/admin-sekolah/users/admin/42/nonaktifkan',
    body: {},
  });
  assert.deepEqual(buatPermintaanStatusAdmin({ userId: '7', aksi: 'aktifkan' }), {
    url: '/api/v1/admin-sekolah/users/admin/7/aktifkan',
    body: {},
  });
  assert.throws(() => buatPermintaanStatusAdmin({ userId: 0, aksi: 'nonaktifkan' }));
  assert.throws(() => buatPermintaanStatusAdmin({ userId: 1, aksi: 'hapus' }));
});

test('kontenDialogStatusAdmin menyebut akibat backend dan tanpa kata ganti Anda', () => {
  const nonaktif = kontenDialogStatusAdmin({ aksi: 'nonaktifkan', nama: 'Budi' });
  assert.match(nonaktif.deskripsi, /sesi masuk/i);
  assert.match(nonaktif.deskripsi, /notifikasi ke perangkat/i);
  assert.match(nonaktif.deskripsi, /hak aksesnya/i);
  assert.match(nonaktif.deskripsi, /tautan aktivasi/i);
  assert.doesNotMatch(nonaktif.deskripsi, /\banda\b/i);

  const aktifkan = kontenDialogStatusAdmin({ aksi: 'aktifkan', nama: 'Budi' });
  assert.match(aktifkan.deskripsi, /hak aksesnya/i);
  assert.match(aktifkan.deskripsi, /tidak dipulihkan/i);
  assert.doesNotMatch(aktifkan.deskripsi, /\banda\b/i);
});

test('bacaHasilStatusAdmin membaca msg dan peringatan sukses secara utuh', () => {
  const denganPeringatan = bacaHasilStatusAdmin({
    msg: 'Admin berhasil dinonaktifkan.',
    peringatan: 'Admin sudah dinonaktifkan, tetapi sesi loginnya belum berhasil dicabut. Ulangi Nonaktifkan agar sesi dicabut.',
    data: { berubah: true, status: 'nonaktif' },
  }, 'nonaktifkan');
  assert.equal(denganPeringatan.pesan, 'Admin berhasil dinonaktifkan.');
  assert.match(denganPeringatan.peringatan, /sesi loginnya belum berhasil dicabut/i);
  assert.equal(denganPeringatan.berubah, true);
  assert.equal(denganPeringatan.status, 'nonaktif');

  const tanpaPeringatan = bacaHasilStatusAdmin({
    msg: 'Admin berhasil diaktifkan kembali.',
    data: { berubah: true, status: 'aktif' },
  }, 'aktifkan');
  assert.equal(tanpaPeringatan.pesan, 'Admin berhasil diaktifkan kembali.');
  assert.equal(tanpaPeringatan.peringatan, null);
});

test('bacaGalatStatusAdmin menangani lima kode utama, urutan msg->message, dan putus jaringan', () => {
  for (const kode of [
    KODE_GALAT_STATUS_ADMIN.NONAKTIF_DIRI_SENDIRI,
    KODE_GALAT_STATUS_ADMIN.ADMIN_TERAKHIR,
    KODE_GALAT_STATUS_ADMIN.AKUN_PUNYA_PROFIL_LAIN,
    KODE_GALAT_STATUS_ADMIN.AKUN_LINTAS_SEKOLAH,
    KODE_GALAT_STATUS_ADMIN.AKUN_DINONAKTIFKAN_SUPER_ADMIN,
  ]) {
    const status = kode === KODE_GALAT_STATUS_ADMIN.AKUN_DINONAKTIFKAN_SUPER_ADMIN ? 403 : 409;
    const dariKode = bacaGalatStatusAdmin({ response: { status, data: { kode } } }, 'nonaktifkan');
    assert.equal(dariKode.kode, kode);
    assert.equal(dariKode.hasilTidakPasti, false);
    assert.ok(dariKode.pesan.length > 10);
    assert.doesNotMatch(dariKode.pesan, /\banda\b/i);
  }

  const prioritasMsg = bacaGalatStatusAdmin({
    response: { status: 409, data: { msg: 'Pesan msg', message: 'Pesan message', kode: 'ADMIN_TERAKHIR' } },
  }, 'nonaktifkan');
  assert.equal(prioritasMsg.pesan, 'Pesan msg');

  const fallbackMessage = bacaGalatStatusAdmin({
    response: { status: 409, data: { message: 'Pesan message', kode: 'ADMIN_TERAKHIR' } },
  }, 'nonaktifkan');
  assert.equal(fallbackMessage.pesan, 'Pesan message');

  const putus = bacaGalatStatusAdmin(new Error('Network Error'), 'nonaktifkan');
  assert.equal(putus.hasilTidakPasti, true);
  assert.equal(putus.perluMuatUlang, true);
  assert.equal(putus.pesan, PESAN_HASIL_TIDAK_PASTI);
  assert.doesNotMatch(putus.pesan, /\banda\b/i);
});

test('OPSI_MUTASI_STATUS_ADMIN mencegah retry otomatis dan jeda luring', () => {
  assert.equal(OPSI_MUTASI_STATUS_ADMIN.retry, false);
  assert.equal(OPSI_MUTASI_STATUS_ADMIN.networkMode, 'always');
});
