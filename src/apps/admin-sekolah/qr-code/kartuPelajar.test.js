import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_WAKTU_UNDUH_ZIP_MS,
  bacaGalatKartuPelajar,
  namaBerkasPngMurid,
  namaBerkasZipKelas,
  sanitasiNamaBerkasKartu,
  tentukanSasaranUnduhPratinjau,
} from './kartuPelajar.js';

test('BATAS_WAKTU_UNDUH_ZIP_MS bernilai sekitar 180 detik', () => {
  assert.equal(BATAS_WAKTU_UNDUH_ZIP_MS, 180_000);
});

test('sanitasi dan penamaan berkas kartu pelajar kelas dan murid', () => {
  assert.equal(sanitasiNamaBerkasKartu('X IPA 1 / A', 'kelas'), 'X_IPA_1__A');
  assert.equal(sanitasiNamaBerkasKartu('', 'siswa'), 'siswa');
  assert.equal(
    namaBerkasZipKelas(5, [{ id: 5, nama_kelas: 'XI IPS 2' }]),
    'kartu_pelajar_XI_IPS_2.zip',
  );
  assert.equal(namaBerkasZipKelas(9, []), 'kartu_pelajar_kelas.zip');
  assert.equal(namaBerkasPngMurid('Budi Santoso'), 'kartu_pelajar_Budi_Santoso.png');
  assert.equal(namaBerkasPngMurid(''), 'kartu_pelajar_siswa.png');
});

test('tentukanSasaranUnduhPratinjau tetap bekerja saat dropdown murid kosong', () => {
  const dariPratinjau = tentukanSasaranUnduhPratinjau({
    previewTarget: { id: 'siswa-1', nama: 'Ani' },
    selectedSiswa: '',
    daftarSiswa: [],
  });
  assert.deepEqual(dariPratinjau, { id: 'siswa-1', nama: 'Ani' });

  const fallbackDropdown = tentukanSasaranUnduhPratinjau({
    previewTarget: null,
    selectedSiswa: 'siswa-2',
    daftarSiswa: [{ id: 'siswa-2', User: { name: 'Candra' } }],
  });
  assert.deepEqual(fallbackDropdown, { id: 'siswa-2', nama: 'Candra' });

  assert.equal(
    tentukanSasaranUnduhPratinjau({ previewTarget: null, selectedSiswa: '', daftarSiswa: [] }),
    null,
  );
});

test('bacaGalatKartuPelajar membaca pesan msg dari Blob pada 409 dan 404', async () => {
  const blob409 = new Blob(
    [JSON.stringify({ msg: 'Murid berstatus lulus tidak dapat dicetak kartunya.', kode: 'SISWA_TIDAK_AKTIF' })],
    { type: 'application/json' },
  );
  const hasil409 = await bacaGalatKartuPelajar(
    { response: { status: 409, data: blob409 } },
    'siswa',
  );
  assert.equal(hasil409.status, 409);
  assert.equal(hasil409.kode, 'SISWA_TIDAK_AKTIF');
  assert.equal(hasil409.pesan, 'Murid berstatus lulus tidak dapat dicetak kartunya.');

  const blob404 = new Blob(
    [JSON.stringify({ msg: 'Tidak ada siswa dalam kelas ini' })],
    { type: 'application/json' },
  );
  const hasil404 = await bacaGalatKartuPelajar(
    { response: { status: 404, data: blob404 } },
    'kelas',
  );
  assert.equal(hasil404.status, 404);
  assert.equal(hasil404.pesan, 'Tidak ada siswa dalam kelas ini');
});

test('bacaGalatKartuPelajar memberi pesan cadangan jelas saat 409/404 tanpa msg atau batas waktu', async () => {
  const hasil409 = await bacaGalatKartuPelajar(
    { response: { status: 409, data: new Blob([''], { type: 'text/plain' }) } },
    'siswa',
  );
  assert.equal(hasil409.status, 409);
  assert.match(hasil409.pesan, /status murid tidak aktif/i);
  assert.doesNotMatch(hasil409.pesan, /\banda\b/i);

  const hasil404Kelas = await bacaGalatKartuPelajar(
    { response: { status: 404, data: {} } },
    'kelas',
  );
  assert.match(hasil404Kelas.pesan, /tidak ada murid aktif/i);

  const hasilTimeout = await bacaGalatKartuPelajar(
    { code: 'ECONNABORTED', message: 'timeout' },
    'kelas',
  );
  assert.equal(hasilTimeout.kode, 'WAKTU_HABIS');
  assert.match(hasilTimeout.pesan, /batas waktu/i);
  assert.doesNotMatch(hasilTimeout.pesan, /\banda\b/i);
});
