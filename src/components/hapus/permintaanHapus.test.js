import test from 'node:test';
import assert from 'node:assert/strict';
import { bacaPenolakanHapus } from '../../utils/penolakanHapus.js';
import {
  sasaranHapusPegawai,
  sasaranHapusSiswa,
  sasaranHapusUserAdmin,
  sasaranHapusUserPegawai,
  sasaranHapusUserSiswa,
  sasaranHapusWali,
} from './sasaranHapus.js';
import {
  OPSI_MUTASI_HAPUS,
  PESAN_KONFIRMASI_HAPUS_EKSKUL,
  buatPermintaanHapusEkskul,
  buatPermintaanHapusKelas,
  buatPermintaanHapusPegawaiGuru,
  buatPermintaanHapusPegawaiStaf,
  buatPermintaanHapusSiswa,
  buatPermintaanHapusStatusKehadiran,
  buatPermintaanHapusTingkat,
  buatPermintaanHapusUserAdmin,
  buatPermintaanHapusUserGuru,
  buatPermintaanHapusUserSiswa,
  buatPermintaanHapusUserStaf,
  buatPermintaanHapusWali,
  perluMuatUlangSetelahGalatHapus,
  siapkanVariabelHapusAkun,
} from './permintaanHapus.js';

test('OPSI_MUTASI_HAPUS: memakai networkMode always agar tidak tertahan saat luring (L-3)', () => {
  assert.equal(OPSI_MUTASI_HAPUS.networkMode, 'always');
});

test('PESAN_KONFIRMASI_HAPUS_EKSKUL: netral, menyebut data terkait dan penolakan riwayat, tanpa kata "Anda" (L-5)', () => {
  assert.match(PESAN_KONFIRMASI_HAPUS_EKSKUL, /data terkait ekstrakurikuler dapat ikut terhapus/i);
  assert.match(PESAN_KONFIRMASI_HAPUS_EKSKUL, /riwayat/i);
  assert.doesNotMatch(PESAN_KONFIRMASI_HAPUS_EKSKUL, /\banda\b/i);
  assert.doesNotMatch(PESAN_KONFIRMASI_HAPUS_EKSKUL, /belum disetujui akan ikut terhapus/i);
});

test('perluMuatUlangSetelahGalatHapus: memuat ulang pada hasilTidakPasti, KONFIRMASI_NAMA_SALAH, dan 404 (L-2)', () => {
  const jaringan = bacaPenolakanHapus(new Error('Network Error'));
  assert.equal(perluMuatUlangSetelahGalatHapus(jaringan), true);

  const namaSalah = bacaPenolakanHapus({
    response: { status: 400, data: { kode: 'KONFIRMASI_NAMA_SALAH', msg: 'Nama tidak cocok' } },
  });
  assert.equal(perluMuatUlangSetelahGalatHapus(namaSalah), true);

  const tidakDitemukan = bacaPenolakanHapus({
    response: { status: 404, data: { msg: 'Data tidak ditemukan' } },
  });
  assert.equal(perluMuatUlangSetelahGalatHapus(tidakDitemukan), true);

  const punyaJejak = bacaPenolakanHapus({
    response: { status: 409, data: { kode: 'PUNYA_JEJAK', msg: 'Punya riwayat' } },
  });
  assert.equal(perluMuatUlangSetelahGalatHapus(punyaJejak), false);

  assert.equal(perluMuatUlangSetelahGalatHapus(null), false);
});

test('buatPermintaanHapusSiswa + siapkanVariabelHapusAkun: mengirim URL /siswa/:id dan badan konfirmasi_nama terisi (membunuh mutan M8)', () => {
  const sasaran = sasaranHapusSiswa({
    id: '11111111-1111-4111-8111-111111111111',
    User: { name: 'Aisyah Putri' },
  });
  const variabel = siapkanVariabelHapusAkun(sasaran, 'Aisyah Putri');
  assert.deepEqual(variabel, {
    id: '11111111-1111-4111-8111-111111111111',
    nama: 'Aisyah Putri',
    konfirmasiNama: 'Aisyah Putri',
  });

  const permintaan = buatPermintaanHapusSiswa(variabel);
  assert.deepEqual(permintaan, {
    url: '/api/v1/admin-sekolah/siswa/11111111-1111-4111-8111-111111111111',
    opsi: {
      data: { konfirmasi_nama: 'Aisyah Putri' },
    },
  });
  assert.equal(permintaan.opsi.data.konfirmasi_nama, 'Aisyah Putri');
  assert.equal(Object.hasOwn(permintaan.opsi, 'params'), false);
});

test('buatPermintaanHapusUserGuru/Staf/Siswa/Admin: mempertahankan params.type dan mengirim konfirmasi_nama di badan (membunuh mutan M7)', () => {
  // Pengguna Guru
  const sasaranGuru = sasaranHapusUserPegawai({ AkunPegawai: { id: 17, name: 'Bu Lestari' } });
  const reqGuru = buatPermintaanHapusUserGuru(siapkanVariabelHapusAkun(sasaranGuru, 'Bu Lestari'));
  assert.deepEqual(reqGuru, {
    url: '/api/v1/admin-sekolah/users/17',
    opsi: {
      data: { konfirmasi_nama: 'Bu Lestari' },
      params: { type: 'pegawai' },
    },
  });

  // Pengguna Staf
  const sasaranStaf = sasaranHapusUserPegawai({ AkunPegawai: { id: 18, name: 'Pak Dedi' } });
  const reqStaf = buatPermintaanHapusUserStaf(siapkanVariabelHapusAkun(sasaranStaf, 'Pak Dedi'));
  assert.deepEqual(reqStaf, {
    url: '/api/v1/admin-sekolah/users/18',
    opsi: {
      data: { konfirmasi_nama: 'Pak Dedi' },
      params: { type: 'pegawai' },
    },
  });

  // Pengguna Siswa
  const sasaranUserSiswa = sasaranHapusUserSiswa({ user_id: 42, name: 'Raka Pratama' });
  const reqUserSiswa = buatPermintaanHapusUserSiswa(siapkanVariabelHapusAkun(sasaranUserSiswa, 'Raka Pratama'));
  assert.deepEqual(reqUserSiswa, {
    url: '/api/v1/admin-sekolah/users/42',
    opsi: {
      data: { konfirmasi_nama: 'Raka Pratama' },
      params: { type: 'siswa' },
    },
  });

  // Pengguna Admin
  const sasaranAdmin = sasaranHapusUserAdmin({ user_id: 9, name: 'Admin Utama' });
  const reqAdmin = buatPermintaanHapusUserAdmin(siapkanVariabelHapusAkun(sasaranAdmin, 'Admin Utama'));
  assert.deepEqual(reqAdmin, {
    url: '/api/v1/admin-sekolah/users/9',
    opsi: {
      data: { konfirmasi_nama: 'Admin Utama' },
      params: { type: 'admin sekolah' },
    },
  });
});

test('buatPermintaanHapusWali, PegawaiGuru, PegawaiStaf, dan empat layar non-akun: URL dan opsi DELETE tepat', () => {
  const sasaranWali = sasaranHapusWali({
    id: '22222222-2222-4222-8222-222222222222',
    punya_akun: true,
    nama_konfirmasi: 'Bapak Slamet',
    nama_wali: 'Bapak Slamet',
    nama_siswa: 'Dina Sari',
  });
  assert.deepEqual(
    buatPermintaanHapusWali(siapkanVariabelHapusAkun(sasaranWali, 'Bapak Slamet')),
    {
      url: '/api/v1/admin-sekolah/wali-siswa/22222222-2222-4222-8222-222222222222',
      opsi: { data: { konfirmasi_nama: 'Bapak Slamet' } },
    },
  );

  const sasaranGuru = sasaranHapusPegawai({ id: 25, User: { name: 'Pak Hendra' } });
  assert.deepEqual(
    buatPermintaanHapusPegawaiGuru(siapkanVariabelHapusAkun(sasaranGuru, 'Pak Hendra')),
    {
      url: '/api/v1/admin-sekolah/guru/25',
      opsi: { data: { konfirmasi_nama: 'Pak Hendra' } },
    },
  );

  const sasaranStaf = sasaranHapusPegawai({ id: 26, User: { name: 'Bu Ratna' } });
  assert.deepEqual(
    buatPermintaanHapusPegawaiStaf(siapkanVariabelHapusAkun(sasaranStaf, 'Bu Ratna')),
    {
      url: '/api/v1/admin-sekolah/staf/26',
      opsi: { data: { konfirmasi_nama: 'Bu Ratna' } },
    },
  );

  assert.equal(siapkanVariabelHapusAkun(null, 'X'), null);
  assert.equal(siapkanVariabelHapusAkun({ id: '', nama: 'X' }, 'X'), null);

  // Empat layar non-akun
  assert.deepEqual(buatPermintaanHapusKelas(7), { url: '/api/v1/admin-sekolah/kelas/7' });
  assert.deepEqual(buatPermintaanHapusEkskul(8), { url: '/api/v1/admin-sekolah/ekskul/8' });
  assert.deepEqual(buatPermintaanHapusTingkat(9), { url: '/api/v1/admin-sekolah/tingkat/9' });
  assert.deepEqual(buatPermintaanHapusStatusKehadiran(10), { url: '/api/v1/admin-sekolah/status-kehadiran/10' });
});
