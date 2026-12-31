import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BATAS_WAKTU_UNDUH_PNG_MS, buatPermintaanUnduhKartuMurid } from './kartuPelajar.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('M8: unduh kartu satuan selalu memakai murid yang sedang dipratinjau', () => {
  const permintaan = buatPermintaanUnduhKartuMurid({ target: { id: 'abc-1', nama: 'Siti Aminah' }, data: {} });
  assert.equal(permintaan.url, '/api/v1/admin-sekolah/kartu-pelajar/download/siswa/abc-1');
  assert.deepEqual(permintaan.opsi, { responseType: 'blob', timeout: BATAS_WAKTU_UNDUH_PNG_MS });
  assert.equal(permintaan.namaBerkas, 'kartu_pelajar_Siti_Aminah.png');
  assert.equal(buatPermintaanUnduhKartuMurid(null), null);
  assert.equal(buatPermintaanUnduhKartuMurid({ target: { id: '' } }), null);
});

test('M8 dan C-M3 sambungan: tombol unduh memakai pratinjau dan galatnya ditulis ke pratinjau (di dalam dialog)', () => {
  const layar = baca('../../../views/apps/admin-sekolah/qr-code/QrCodeGenerateList.jsx');
  assert.match(layar, /buatPermintaanUnduhKartuMurid\(pratinjau\)/);
  const awal = layar.indexOf('const handleDownloadSiswa');
  const akhir = layar.indexOf('return (', awal);
  const badan = layar.slice(awal, akhir);
  assert.doesNotMatch(badan, /setError\(/);
  assert.match(badan, /galatUnduh: info\.pesan/);
  const dialog = layar.slice(layar.indexOf('<Dialog'), layar.indexOf('</Dialog>'));
  assert.match(dialog, /pratinjau\.galatUnduh/);
});
