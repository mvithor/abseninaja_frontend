import test from 'node:test';
import assert from 'node:assert/strict';
import { bagianBerikutnya, bersihkanBagian, isianKosong, ringkasBagian, statusBagian, validasiBagian } from './waliConfig.js';

const ekonomiOk = { penghasilan_rentang: '1_3', bantuan: ['KIP'], tanggungan: 4, pekerjaan_ayah: 'Petani', pekerjaan_ibu: 'Ibu rumah tangga' };
const geoOk = { kecamatan: 'Natar', desa: 'Sukamaju', jarak_km: 12.5, waktu_tempuh_menit: 40 };

test('ekonomi: lengkap vs kosong, bantuan opsional', () => {
  assert.deepEqual(validasiBagian('ekonomi', ekonomiOk), {});
  assert.deepEqual(validasiBagian('ekonomi', { ...ekonomiOk, bantuan: [] }), {});
  const e = validasiBagian('ekonomi', isianKosong('ekonomi'));
  assert.ok(e.penghasilan_rentang && e.pekerjaan_ayah && e.pekerjaan_ibu);
  assert.equal(e.tanggungan, undefined, 'tanggungan punya nilai awal valid');
  assert.ok(validasiBagian('ekonomi', { ...ekonomiOk, tanggungan: 0 }).tanggungan);
  assert.ok(validasiBagian('ekonomi', { ...ekonomiOk, bantuan: ['XYZ'] }).bantuan);
});

test('geografis: jarak dan waktu harus angka valid', () => {
  assert.deepEqual(validasiBagian('geografis', geoOk), {});
  assert.ok(validasiBagian('geografis', { ...geoOk, jarak_km: 0 }).jarak_km);
  assert.ok(validasiBagian('geografis', { ...geoOk, jarak_km: '' }).jarak_km);
  assert.ok(validasiBagian('geografis', { ...geoOk, waktu_tempuh_menit: 12.5 }).waktu_tempuh_menit);
  assert.ok(validasiBagian('geografis', { ...geoOk, desa: ' ' }).desa);
});

test('kesehatan: kondisi wajib bila tidak sehat; "Tidak tahu" golongan darah sah', () => {
  assert.deepEqual(validasiBagian('kesehatan', { status: 'sehat', kondisi: [], golongan_darah: 'tidak_tahu' }), {});
  assert.ok(validasiBagian('kesehatan', { status: 'perlu_perhatian', kondisi: [], golongan_darah: 'O' }).kondisi);
  assert.deepEqual(validasiBagian('kesehatan', { status: 'khusus', kondisi: ['Epilepsi'], golongan_darah: 'O' }), {});
  assert.ok(validasiBagian('kesehatan', { status: '', kondisi: [], golongan_darah: '' }).status);
});

test('kendaraan: SIM wajib dijawab hanya untuk motor', () => {
  assert.deepEqual(validasiBagian('kendaraan', { moda: 'diantar', punya_sim: null }), {});
  assert.ok(validasiBagian('kendaraan', { moda: 'motor', punya_sim: null }).punya_sim);
  assert.deepEqual(validasiBagian('kendaraan', { moda: 'motor', punya_sim: false }), {});
  assert.ok(validasiBagian('kendaraan', { moda: '' }).moda);
});

test('bagian tidak dikenal ditolak', () => {
  assert.ok(validasiBagian('lain', {})._bagian);
  assert.equal(statusBagian('lain', {}), 'kosong');
});

test('statusBagian', () => {
  assert.equal(statusBagian('ekonomi', ekonomiOk), 'lengkap');
  assert.equal(statusBagian('ekonomi', isianKosong('ekonomi')), 'kosong');
  assert.equal(statusBagian('ekonomi', null), 'kosong');
});

test('bersihkanBagian: trim, unik, SIM hanya untuk motor, kondisi kosong bila sehat', () => {
  assert.deepEqual(bersihkanBagian('ekonomi', { ...ekonomiOk, bantuan: ['KIP', 'KIP'], tanggungan: '5', pekerjaan_ayah: ' Petani ' }), { ...ekonomiOk, bantuan: ['KIP'], tanggungan: 5 });
  assert.equal(bersihkanBagian('kendaraan', { moda: 'diantar', punya_sim: true }).punya_sim, null);
  assert.equal(bersihkanBagian('kendaraan', { moda: 'motor', punya_sim: true }).punya_sim, true);
  assert.deepEqual(bersihkanBagian('kesehatan', { status: 'sehat', kondisi: ['Asma'], golongan_darah: 'A', alergi: '  ' }).kondisi, []);
  assert.equal(bersihkanBagian('kesehatan', { status: 'sehat', kondisi: [], golongan_darah: 'A', alergi: '  ' }).alergi, null);
});

test('ringkasBagian', () => {
  assert.equal(ringkasBagian('ekonomi', ekonomiOk), 'Rp1–3 juta · 4 tanggungan · KIP');
  assert.equal(ringkasBagian('geografis', geoOk), '12,5 km · ± 40 menit · Sukamaju');
  assert.equal(ringkasBagian('kendaraan', { moda: 'motor', punya_sim: false }), 'Naik motor sendiri · belum punya SIM');
  assert.equal(ringkasBagian('ekonomi', null), '');
});

test('bagianBerikutnya: urut, melingkar, null bila semua lengkap', () => {
  const s = { ekonomi: 'lengkap', geografis: 'kosong', kesehatan: 'kosong', kendaraan: 'lengkap' };
  assert.equal(bagianBerikutnya(s), 'geografis');
  assert.equal(bagianBerikutnya(s, 'geografis'), 'kesehatan');
  assert.equal(bagianBerikutnya(s, 'kesehatan'), 'geografis', 'melingkar ke bagian belum lengkap sebelumnya');
  assert.equal(bagianBerikutnya({ ekonomi: 'lengkap', geografis: 'lengkap', kesehatan: 'lengkap', kendaraan: 'lengkap' }), null);
});

test('galat API: retry hanya untuk jaringan/5xx, peta 422, pesan ramah', async () => {
  const { bolehUlang, petaGalatServer, pesanGalatWali, statusGalat } = await import('./waliConfig.js');
  const galat = (status, data = {}) => ({ response: { status, data } });
  assert.equal(bolehUlang(0, galat(404)), false);
  assert.equal(bolehUlang(0, galat(429)), false);
  assert.equal(bolehUlang(0, galat(500)), true);
  assert.equal(bolehUlang(2, galat(500)), false);
  assert.equal(bolehUlang(0, new Error('Network Error')), true);
  assert.equal(statusGalat(new Error('x')), null);

  assert.deepEqual(petaGalatServer(galat(422, { errors: { desa: 'Isi nama desa / kelurahan.', kecamatan: ['Isi nama kecamatan.'] } })), {
    desa: 'Isi nama desa / kelurahan.',
    kecamatan: 'Isi nama kecamatan.',
  });
  assert.deepEqual(petaGalatServer(galat(404, { errors: { x: 'y' } })), {});
  assert.deepEqual(petaGalatServer(galat(422, { msg: 'tanpa errors' })), {});

  assert.equal(pesanGalatWali(galat(429, { msg: 'Terlalu banyak permintaan. Coba lagi sebentar.' })), 'Terlalu banyak permintaan. Coba lagi sebentar.');
  assert.equal(pesanGalatWali(galat(413, { msg: 'Data yang dikirim terlalu besar' })), 'Data yang dikirim terlalu besar');
  assert.match(pesanGalatWali(galat(500, { msg: 'Internal Server Error' })), /tetap ada di tab ini/);
  assert.match(pesanGalatWali(new Error('Network Error')), /koneksi internet/);
  assert.equal(pesanGalatWali(galat(403, {}), 'cadangan'), 'cadangan');
});

test('galat API: 404 anak vs 404 bagian, pesan 415 berkunci message', async () => {
  const { anakTidakDitemukan, pesanGalatWali, PESAN_BAGIAN_TIDAK_DITEMUKAN } = await import('./waliConfig.js');
  const galat = (status, data = {}) => ({ response: { status, data } });
  assert.equal(anakTidakDitemukan(galat(404, { msg: 'Data anak tidak ditemukan' })), true);
  assert.equal(anakTidakDitemukan(galat(404, {})), true, '404 tanpa msg diperlakukan sebagai anak tidak ditemukan');
  assert.equal(anakTidakDitemukan(galat(404, { msg: PESAN_BAGIAN_TIDAK_DITEMUKAN })), false);
  assert.equal(anakTidakDitemukan(galat(422, {})), false);
  assert.equal(anakTidakDitemukan(new Error('Network Error')), false);
  assert.equal(pesanGalatWali(galat(415, { message: 'Content-Encoding tidak didukung' })), 'Content-Encoding tidak didukung');
  // 503 apa pun di portal wali berarti "coba lagi sebentar", bukan "server bermasalah".
  assert.equal(pesanGalatWali(galat(503, { msg: 'Layanan autentikasi sedang bermasalah. Coba lagi.' })), 'Layanan sibuk, coba lagi');
});
