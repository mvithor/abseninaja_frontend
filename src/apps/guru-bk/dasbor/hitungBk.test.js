import test from 'node:test';
import assert from 'node:assert/strict';
import { keMenit, selisihTeks, skalaSumbu, telatHari } from './hitungBk.js';

test('skala sumbu memakai langkah bulat dan memuat nilai terbesar', () => {
  assert.deepEqual(skalaSumbu(10), { langkah: 5, puncak: 15 });
  assert.deepEqual(skalaSumbu(1), { langkah: 1, puncak: 3 });
  assert.deepEqual(skalaSumbu(9), { langkah: 5, puncak: 15 });
  assert.deepEqual(skalaSumbu(16), { langkah: 10, puncak: 30 });
});

test('skala sumbu tetap waras saat belum ada data', () => {
  assert.deepEqual(skalaSumbu(0), { langkah: 1, puncak: 3 });
  assert.deepEqual(skalaSumbu(undefined), { langkah: 1, puncak: 3 });
});

test('keMenit membaca jam dinding sekolah', () => {
  assert.equal(keMenit('07:30'), 450);
  assert.equal(keMenit('7:05'), 425);
  assert.equal(keMenit('00:00'), 0);
  assert.equal(keMenit(''), null);
  assert.equal(keMenit(undefined), null);
});

test('selisih waktu sesi berikutnya dibaca sebagai menit atau jam', () => {
  assert.equal(selisihTeks(0), 'sekarang');
  assert.equal(selisihTeks(-5), 'sekarang');
  assert.equal(selisihTeks(45), '45 menit lagi');
  assert.equal(selisihTeks(60), '1 jam lagi');
  assert.equal(selisihTeks(150), '3 jam lagi');
});

test('telat hari dihitung dari tanggal sekolah, bukan zona waktu peramban', () => {
  assert.equal(telatHari('2026-12-20', '2026-12-23'), 3);
  assert.equal(telatHari('2026-12-23', '2026-12-23'), 0);
  assert.equal(telatHari('2026-12-25', '2026-12-23'), -2);
  // Melintasi pergantian bulan dan tahun.
  assert.equal(telatHari('2026-12-31', '2027-01-02'), 2);
  assert.equal(telatHari(null, '2026-12-23'), 0);
});
