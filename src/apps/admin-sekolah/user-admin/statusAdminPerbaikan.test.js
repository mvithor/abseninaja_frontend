import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  OPSI_MUTASI_STATUS_ADMIN,
  PESAN_HASIL_TIDAK_PASTI,
  PESAN_STATUS_ADMIN_BELUM_TERSEDIA,
  aksiBarisAdmin,
  bacaGalatStatusAdmin,
  buatPermintaanStatusAdmin,
  keadaanKonfirmasiStatusAdmin,
  kontenDialogStatusAdmin,
  kunciSasaranAdmin,
} from './statusAdmin.js';
import { buatPenyimpanKunci, catatHasilMutasiPadaKunci } from '../../../utils/hasilTidakPasti.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('C-H1: admin nonaktif dapat mengulang nonaktifkan (cabut sesi) selain mengaktifkan', () => {
  const aksi = aksiBarisAdmin({ user_id: 5, name: 'Rina', status_akun: 'nonaktif' });
  assert.deepEqual(aksi.map((a) => [a.aksi, a.ulang]), [['aktifkan', false], ['nonaktifkan', true]]);
  assert.ok(aksi.every((a) => a.ariaLabel.includes('Rina')));
  const aktif = aksiBarisAdmin({ user_id: 5, name: 'Rina', status_akun: 'aktif' });
  assert.deepEqual(aktif.map((a) => [a.aksi, a.ulang]), [['nonaktifkan', false]]);
  assert.match(aktif[0].ariaLabel, /Rina/);
  assert.deepEqual(aksiBarisAdmin({ status_akun: 'anonim' }), []);

  const konten = kontenDialogStatusAdmin({ aksi: 'nonaktifkan', nama: 'Rina', ulang: true });
  assert.equal(konten.labelKonfirmasi, 'Ulangi Nonaktifkan');
  assert.match(konten.deskripsi, /tetap nonaktif/);
  assert.match(konten.deskripsi, /sesi/);
  assert.doesNotMatch(konten.deskripsi, /Anda/);
  assert.deepEqual(buatPermintaanStatusAdmin({ userId: 5, aksi: 'nonaktifkan' }), {
    url: '/api/v1/admin-sekolah/users/admin/5/nonaktifkan',
    body: {},
  });
});

test('C-H1 sambungan: tabel meneruskan objek aksi baris ke handleUbahStatus', () => {
  const tabel = baca('./List/UserAdminTable.jsx');
  assert.match(tabel, /aksiBarisAdmin\(adminUser\)\.map/);
  assert.match(tabel, /handleUbahStatus\(adminUser, aksiBaris\)/);
});

test('C-M2: 500, 502, 504 apa pun badannya belum pasti tanpa "Internal Server Error"', () => {
  for (const respons of [
    { status: 500, data: { msg: 'Internal Server Error' } },
    { status: 502, data: '<html>Bad Gateway</html>' },
    { status: 504, data: '<html>Gateway Timeout</html>' },
  ]) {
    const galat = bacaGalatStatusAdmin({ response: respons }, 'nonaktifkan');
    assert.equal(galat.hasilTidakPasti, true, `status ${respons.status}`);
    assert.equal(galat.pesan, PESAN_HASIL_TIDAK_PASTI);
  }
  assert.equal(OPSI_MUTASI_STATUS_ADMIN.networkMode, 'always');
  const lama = bacaGalatStatusAdmin({ response: { status: 404, data: { error: 'Endpoint not found' } } }, 'nonaktifkan');
  assert.equal(lama.pesan, PESAN_STATUS_ADMIN_BELUM_TERSEDIA);
  assert.equal(lama.hasilTidakPasti, false);
  const lokal = bacaGalatStatusAdmin((() => { try { buatPermintaanStatusAdmin({ userId: 0, aksi: 'x' }); } catch (e) { return e; } return null; })(), 'nonaktifkan');
  assert.equal(lokal.hasilTidakPasti, false);
});

test('M5/C-M1: kunci admin bertahan saat peringatan ditutup dan dialog dibuka ulang, tombol tetap terkunci', () => {
  const p = buatPenyimpanKunci();
  const kunci = kunciSasaranAdmin(9);
  assert.equal(kunci, 'admin:9');
  catatHasilMutasiPadaKunci({ penyimpan: p, kunci, hasilTidakPasti: true, pesan: PESAN_HASIL_TIDAK_PASTI });
  // Peringatan ditutup atau dialog dibuka ulang: komponen membaca entri yang sama dari penyimpan.
  const entri = p.ambil(kunciSasaranAdmin('9'));
  assert.equal(keadaanKonfirmasiStatusAdmin({ entriKunci: entri }).terkunci, true);
  assert.equal(keadaanKonfirmasiStatusAdmin({ entriKunci: null }).terkunci, false);
  assert.equal(keadaanKonfirmasiStatusAdmin({ entriKunci: null, memproses: true }).terkunci, true);
  assert.equal(keadaanKonfirmasiStatusAdmin({ entriKunci: null, sedangMuatUlang: true }).terkunci, true);
  assert.equal(kunciSasaranAdmin('abc'), null);
});

test('M5 sambungan: daftar admin memakai kunci bersama untuk tombol dan penjaga kirim', () => {
  const daftar = baca('../../../views/apps/admin-sekolah/user-admin/UserAdminList.jsx');
  assert.match(daftar, /useKunciHasilTidakPasti\(kunciSasaranAdmin\(sasaranStatus\?\.userId\)/);
  assert.match(daftar, /entriKunci: kunciStatus\.entri/);
  assert.match(daftar, /if \(!dialogStatus\.terbuka \|\| !sasaranStatus \|\| keadaanKonfirmasi\.terkunci\) return;/);
  assert.match(daftar, /disabled=\{keadaanKonfirmasi\.terkunci\}/);
  assert.doesNotMatch(daftar, /refetchQueries\(\{ queryKey: \['userAdmin'\] \}\)/);
});
