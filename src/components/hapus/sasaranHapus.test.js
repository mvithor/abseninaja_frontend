import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PETUNJUK_WALI_TANPA_AKUN,
  bersihNamaPembanding,
  sasaranHapusPegawai,
  sasaranHapusSiswa,
  sasaranHapusUserAdmin,
  sasaranHapusUserPegawai,
  sasaranHapusUserSiswa,
  sasaranHapusWali,
} from './sasaranHapus.js';

test('bersihNamaPembanding: menganggap kosong atau tanda hubung tunggal kosong, tetapi mempertahankan tanda hubung di dalam nama', () => {
  assert.equal(bersihNamaPembanding(''), '');
  assert.equal(bersihNamaPembanding('   '), '');
  assert.equal(bersihNamaPembanding('-'), '');
  assert.equal(bersihNamaPembanding('  -  '), '');
  assert.equal(bersihNamaPembanding(null), '');
  assert.equal(bersihNamaPembanding(undefined), '');
  assert.equal(bersihNamaPembanding('  Budi Santoso  '), 'Budi Santoso');
  assert.equal(bersihNamaPembanding('Al-Fatih'), 'Al-Fatih');
});

test('sasaranHapusSiswa: mengambil id siswa dan User.name akun murid', () => {
  assert.equal(sasaranHapusSiswa(null), null);
  assert.equal(sasaranHapusSiswa({ id: '', User: { name: 'Budi' } }), null);

  assert.deepEqual(
    sasaranHapusSiswa({
      id: '11111111-1111-4111-8111-111111111111',
      nis: '1234567890',
      User: { name: 'Aisyah Putri' },
    }),
    { id: '11111111-1111-4111-8111-111111111111', nama: 'Aisyah Putri' },
  );

  assert.deepEqual(
    sasaranHapusSiswa({
      id: '11111111-1111-4111-8111-111111111111',
      User: null,
    }),
    { id: '11111111-1111-4111-8111-111111111111', nama: '' },
  );
});

test('sasaranHapusUserSiswa, sasaranHapusUserPegawai, dan sasaranHapusUserAdmin: memakai user_id/AkunPegawai.id dan type yang tepat', () => {
  assert.deepEqual(
    sasaranHapusUserSiswa({ user_id: 42, name: 'Raka Pratama', email: 'raka@example.com' }),
    { id: 42, nama: 'Raka Pratama', type: 'siswa' },
  );
  assert.equal(sasaranHapusUserSiswa({ user_id: 0, name: 'Nol' }), null);

  assert.deepEqual(
    sasaranHapusUserPegawai({ AkunPegawai: { id: 17, name: 'Bu Lestari', email: 'lestari@example.com' } }),
    { id: 17, nama: 'Bu Lestari', type: 'pegawai' },
  );
  assert.equal(sasaranHapusUserPegawai({ AkunPegawai: null }), null);

  assert.deepEqual(
    sasaranHapusUserAdmin({ user_id: 9, name: 'Admin Utama', email: 'admin@example.com' }),
    { id: 9, nama: 'Admin Utama', type: 'admin sekolah' },
  );
  assert.equal(sasaranHapusUserAdmin({ user_id: 'bukan-angka', name: 'X' }), null);
});

test('sasaranHapusPegawai: mengambil id pegawai dan nama akun dari User.name atau AkunPegawai.name', () => {
  assert.deepEqual(
    sasaranHapusPegawai({ id: 25, User: { name: 'Pak Hendra' } }),
    { id: 25, nama: 'Pak Hendra' },
  );
  assert.deepEqual(
    sasaranHapusPegawai({ id: 26, AkunPegawai: { name: 'Bu Ratna' } }),
    { id: 26, nama: 'Bu Ratna' },
  );
  assert.deepEqual(
    sasaranHapusPegawai({ id: 27, User: { name: '-' } }),
    { id: 27, nama: '' },
  );
  assert.equal(sasaranHapusPegawai({ id: -1, User: { name: 'X' } }), null);
});

test('sasaranHapusWali: memprioritaskan nama_konfirmasi, memakai nama_wali, atau jatuh ke nama_siswa dengan petunjuk bila tanpa akun', () => {
  const idWali = '22222222-2222-4222-8222-222222222222';

  // Baris wali dengan akun normal
  assert.deepEqual(
    sasaranHapusWali({ id: idWali, nama_wali: 'Bapak Slamet', nama_siswa: 'Dina Sari' }),
    { id: idWali, nama: 'Bapak Slamet', petunjuk: null },
  );

  // Baris wali tanpa akun (nama_wali "-") -> pakai nama_siswa + petunjuk
  const tanpaAkun = sasaranHapusWali({ id: idWali, nama_wali: '-', nama_siswa: 'Dina Sari' });
  assert.deepEqual(tanpaAkun, {
    id: idWali,
    nama: 'Dina Sari',
    petunjuk: PETUNJUK_WALI_TANPA_AKUN,
  });
  assert.match(tanpaAkun.petunjuk, /murid/i);
  assert.doesNotMatch(tanpaAkun.petunjuk, /\banda\b/i);

  // Baris dengan nama_konfirmasi diutamakan atas nama_wali
  assert.deepEqual(
    sasaranHapusWali({
      id: idWali,
      nama_konfirmasi: 'Nama Konfirmasi Server',
      nama_wali: 'Bapak Slamet',
      nama_siswa: 'Dina Sari',
    }),
    { id: idWali, nama: 'Nama Konfirmasi Server', petunjuk: null },
  );

  // Baris tanpa akun yang juga memuat nama_konfirmasi sama dengan nama_siswa -> tetap tampilkan petunjuk
  assert.deepEqual(
    sasaranHapusWali({
      id: idWali,
      nama_konfirmasi: 'Dina Sari',
      nama_wali: '-',
      nama_siswa: 'Dina Sari',
    }),
    { id: idWali, nama: 'Dina Sari', petunjuk: PETUNJUK_WALI_TANPA_AKUN },
  );

  // Keduanya "-" -> nama kosong agar dialog menonaktifkan tombol hapus
  assert.deepEqual(
    sasaranHapusWali({ id: idWali, nama_wali: '-', nama_siswa: '-' }),
    { id: idWali, nama: '', petunjuk: null },
  );

  assert.equal(sasaranHapusWali(null), null);
});
