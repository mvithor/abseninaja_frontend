import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  daftarGalatServer,
  formatJam,
  formatTanggal,
  geserBulan,
  halamanNotifBerikutnya,
  hariIni,
  jenisGalatMobile,
  nadaKehadiran,
  pesanMobile,
  rentangJam,
  responsTanpaAnak,
  tanggalHariIni,
  urai,
  validasiFoto,
  validasiIzin,
} from './mobileConfig.js';

const galat = (status, data) => ({ response: { status, data } });

test('pesanMobile membaca msg atau message', () => {
  assert.equal(pesanMobile(galat(400, { msg: 'A' })), 'A');
  assert.equal(pesanMobile(galat(404, { message: 'B' })), 'B');
  assert.equal(pesanMobile(galat(400, {}), 'cadangan'), 'cadangan');
  assert.match(pesanMobile({}), /koneksi/);
  assert.match(pesanMobile(galat(500, { msg: 'Internal Server Error' })), /Server/);
});

test('jenisGalatMobile membedakan dua jenis 403 (PRD §6.3)', () => {
  assert.equal(jenisGalatMobile(galat(401, { msg: 'Akses ditolak. Silakan login kembali' })), 'sesi');
  assert.equal(jenisGalatMobile(galat(403, { msg: 'Akses ditolak. Silakan login kembali' })), 'sesi');
  assert.equal(jenisGalatMobile(galat(403, { msg: 'Token tidak valid atau sudah kadaluarsa.' })), 'sesi');
  assert.equal(jenisGalatMobile(galat(403, { msg: 'Akses Ditolak' })), 'sesi');
  assert.equal(jenisGalatMobile(galat(403, { msg: 'Akses ditolak.', code: 'INVALID_ROLE_FOR_MOBILE' })), 'peran');
  assert.equal(jenisGalatMobile(galat(403, { msg: 'Anda tidak memiliki akses ke siswa tersebut.' })), 'lainnya');
});

test('jenisGalatMobile mengenali keadaan kosong dan wali utama', () => {
  assert.equal(jenisGalatMobile(galat(403, { msg: 'Anda bukan wali utama dari siswa manapun atau data siswa tidak ditemukan.' })), 'bukan-utama');
  assert.equal(jenisGalatMobile(galat(404, { msg: 'Wali utama tidak ditemukan atau belum terhubung dengan siswa.' })), 'bukan-utama');
  assert.equal(jenisGalatMobile(galat(404, { msg: 'Profil wali utama tidak ditemukan' })), 'bukan-utama');
  assert.equal(jenisGalatMobile(galat(404, { message: 'Tidak ada anak yang terhubung' })), 'tanpa-anak');
  assert.equal(jenisGalatMobile(galat(404, { msg: 'Data anak tidak ditemukan' })), 'tanpa-anak');
  assert.equal(jenisGalatMobile(galat(422, { msg: 'Anak belum terdaftar di kelas manapun' })), 'tanpa-kelas');
  assert.equal(jenisGalatMobile(galat(400, { msg: 'Semester aktif belum diatur.' })), 'semester');
  assert.equal(jenisGalatMobile(galat(404, { message: 'Semester aktif tidak ditemukan' })), 'semester');
  assert.equal(jenisGalatMobile({ kode: 'TANPA_SESI' }), 'tanpa-sesi');
});

test('responsTanpaAnak: { anak: [] } tanpa data', () => {
  assert.equal(responsTanpaAnak({ anak: [], message: 'Wali belum memiliki data anak.' }), true);
  assert.equal(responsTanpaAnak({ anak: [{}] }), false);
  assert.equal(responsTanpaAnak({ data: [] }), false);
});

test('formatJam menangani HH:mm:ss, HH.mm, dan rentang', () => {
  assert.equal(formatJam('07:00:00'), '07.00');
  assert.equal(formatJam('6.52'), '06.52');
  assert.equal(formatJam('07.00'), '07.00');
  assert.equal(formatJam('07:00 - 08:30'), '07.00–08.30');
  assert.equal(formatJam('15.30 - 17.00'), '15.30–17.00');
  assert.equal(formatJam(null), '');
  assert.equal(formatJam('pagi'), 'pagi');
  assert.equal(rentangJam('07:00:00', '08:30:00'), '07.00–08.30');
});

test('urai & formatTanggal menerima tiga format tanggal server', () => {
  assert.deepEqual(urai('2026-12-08'), { y: 2026, m: 12, d: 8 });
  assert.deepEqual(urai('05-12-2026'), { y: 2026, m: 12, d: 5 });
  assert.deepEqual(urai('09/12/2026'), { y: 2026, m: 12, d: 9 });
  assert.equal(formatTanggal('2026-12-08', { hari: true }), 'Selasa, 8 Des 2026');
  assert.equal(formatTanggal('05-12-2026', { panjang: true }), '5 Desember 2026');
});

test('hari & tanggal mengikuti zona sekolah, bukan perangkat', () => {
  const now = new Date('2026-12-08T18:30:00Z'); // 9 Des 01.30 WIB, masih 8 Des di UTC
  assert.equal(tanggalHariIni('Asia/Jakarta', now), '2026-12-09');
  assert.equal(hariIni('Asia/Jakarta', now), 'Rabu');
  assert.equal(hariIni('UTC', now), 'Selasa');
});

test('geserBulan melewati batas tahun', () => {
  assert.deepEqual(geserBulan({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
  assert.deepEqual(geserBulan({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
});

test('nadaKehadiran', () => {
  assert.equal(nadaKehadiran('Hadir'), 'sukses');
  assert.equal(nadaKehadiran('TANPA KETERANGAN'), 'galat');
  assert.equal(nadaKehadiran(null), 'netral');
});

test('notifikasi berhenti saat halaman lebih pendek dari limit (PRD §8 no. 10)', () => {
  assert.equal(halamanNotifBerikutnya(new Array(20), [[], []], 20), 3);
  assert.equal(halamanNotifBerikutnya(new Array(7), [[]], 20), undefined);
  assert.equal(halamanNotifBerikutnya([], [[]], 20), undefined);
});

test('validasiIzin', () => {
  const sah = { siswa_id: 'a', status_kehadiran_id: 4, tanggal_mulai: '2026-12-10', tanggal_selesai: '2026-12-11' };
  assert.deepEqual(validasiIzin(sah), {});
  assert.ok(validasiIzin({ ...sah, tanggal_selesai: '2026-12-09' }).tanggal_selesai);
  assert.ok(validasiIzin({ ...sah, alasan: 'x'.repeat(2001) }).alasan);
  assert.ok(validasiIzin({ ...sah, lampiran: { type: 'image/gif', size: 10 } }).lampiran);
  assert.ok(validasiIzin({ ...sah, lampiran: { type: 'application/pdf', size: 6 * 1024 * 1024 } }).lampiran);
  assert.deepEqual(Object.keys(validasiIzin({})).sort(), ['siswa_id', 'status_kehadiran_id', 'tanggal_mulai', 'tanggal_selesai']);
});

test('validasiFoto membatasi 1 MB', () => {
  assert.equal(validasiFoto({ type: 'image/png', size: 1024 }), '');
  assert.match(validasiFoto({ type: 'image/png', size: 2 * 1024 * 1024 }), /1 MB/);
  assert.match(validasiFoto({ type: 'application/pdf', size: 10 }), /gambar/);
});

test('daftarGalatServer membaca larik errors', () => {
  assert.deepEqual(daftarGalatServer(galat(400, { msg: 'Validasi gagal', errors: ['siswa wajib dipilih', 3] })), ['siswa wajib dipilih']);
  assert.deepEqual(daftarGalatServer(galat(400, { msg: 'x' })), []);
});
