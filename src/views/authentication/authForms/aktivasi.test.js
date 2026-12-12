import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  KETERANGAN_SANDI_BARU,
  PESAN_SUKSES_APLIKASI,
  PESAN_SUKSES_WEB,
  adalahTokenAktivasiValid,
  bacaPesanGalatAktivasi,
  buatUrlFormAktivasi,
  infoSuksesAktivasi,
  periksaSandiBaru,
  tentukanTampilanAktivasi,
} from './aktivasi.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('adalahTokenAktivasiValid menolak token kosong atau yang mengandung segmen titik', () => {
  for (const tidakValid of [
    '',
    '   ',
    null,
    undefined,
    '.',
    '..',
    '%2e',
    '%2E',
    '%2e%2e',
    '.%2e',
    '%252e',
    'abc/../def',
    'abc%2f..%2fdef',
    'abc%ZZ',
  ]) {
    assert.equal(adalahTokenAktivasiValid(tidakValid), false, String(tidakValid));
    assert.throws(() => buatUrlFormAktivasi(tidakValid));
  }

  for (const valid of ['abc-123', 'token.v1', 'tok+1/2?x=1']) {
    assert.equal(adalahTokenAktivasiValid(valid), true, valid);
  }
  assert.equal(buatUrlFormAktivasi('abc+123?x=1'), '/api/v1/aktivasi/abc%2B123%3Fx%3D1');
  assert.equal(tentukanTampilanAktivasi({ tokenValid: false, isSuccess: false }), 'galat_tautan');
  assert.equal(tentukanTampilanAktivasi({ tokenValid: false, isSuccess: true }), 'sukses');
});

test('infoSuksesAktivasi membedakan jalur wali (/auth/aktivasi/) dan jalur mitra (/aktivasi/)', () => {
  const wali = infoSuksesAktivasi('/auth/aktivasi/token-wali-123');
  assert.equal(wali.tampilkanTombolWeb, false);
  assert.equal(wali.pesan, PESAN_SUKSES_APLIKASI);
  assert.match(wali.pesan, /aplikasi/i);
  assert.doesNotMatch(wali.pesan, /\banda\b/i);

  const mitra = infoSuksesAktivasi('/aktivasi/token-mitra-123');
  assert.equal(mitra.tampilkanTombolWeb, true);
  assert.equal(mitra.pesan, PESAN_SUKSES_WEB);
  assert.match(mitra.pesan, /web/i);
  assert.doesNotMatch(mitra.pesan, /\banda\b/i);
});

test('tentukanTampilanAktivasi mendahulukan cabang sukses di atas memuat dan galat', () => {
  assert.equal(
    tentukanTampilanAktivasi({ isSuccess: true, isError: true, isLoading: false, adaData: false }),
    'sukses',
  );
  assert.equal(
    tentukanTampilanAktivasi({ isSuccess: true, isError: false, isLoading: true, adaData: false }),
    'sukses',
  );
  assert.equal(
    tentukanTampilanAktivasi({ isSuccess: false, isActivated: true, isError: true, adaData: true }),
    'sukses',
  );
});

test('tentukanTampilanAktivasi tidak menimpa formulir yang sudah memuat data saat muat ulang gagal', () => {
  assert.equal(
    tentukanTampilanAktivasi({ isSuccess: true, isError: false, isLoading: false, adaData: true }),
    'sukses',
  );
  assert.equal(
    tentukanTampilanAktivasi({ isLoading: true, adaData: false }),
    'memuat',
  );
  assert.equal(
    tentukanTampilanAktivasi({ isError: true, adaData: false }),
    'galat',
  );
  assert.equal(
    tentukanTampilanAktivasi({ isError: true, adaData: true }),
    'form',
  );
  assert.equal(
    tentukanTampilanAktivasi({ isLoading: true, adaData: true }),
    'form',
  );
  assert.equal(
    tentukanTampilanAktivasi({ isLoading: false, isError: false, adaData: true }),
    'form',
  );
});

test('AuthActivation terhubung ke tentukanTampilanAktivasi, infoSuksesAktivasi, dan proteksi kueri', () => {
  const sumber = baca('./AuthActivation.jsx');
  assert.match(sumber, /adalahTokenAktivasiValid\(token\)/);
  // Opsi kueri dan mutasi dibangun di aktivasi.js (diuji perilakunya di aktivasiPrivasi.test.js); komponen hanya memasangnya.
  assert.match(sumber, /opsiKueriFormAktivasi\(\{ klien: axiosInstance, token, aktif: !berhasil \}\)/);
  assert.match(sumber, /opsiMutasiAktivasi\(\{/);
  assert.match(sumber, /isSuccess:\s*berhasil/);
  const opsiKueri = baca('./aktivasi.js');
  assert.match(opsiKueri, /buatUrlFormAktivasi\(token\)/);
  assert.match(opsiKueri, /enabled:\s*adalahTokenAktivasiValid\(token\)\s*&&\s*aktif/);
  assert.match(opsiKueri, /refetchOnWindowFocus:\s*false/);
  assert.match(opsiKueri, /refetchOnReconnect:\s*false/);
  assert.match(sumber, /const tampilan = tentukanTampilanAktivasi\(/);
  assert.match(sumber, /if\s*\(tampilan === 'sukses'\)/);
  assert.match(sumber, /infoSuksesAktivasi\(pathname\)/);
  // Cabang sukses tidak memakai <Alerts> auto-hide dan hanya menampilkan pesan satu kali
  const awalSukses = sumber.indexOf("if (tampilan === 'sukses')");
  const akhirSukses = sumber.indexOf("if (tampilan === 'memuat')", awalSukses);
  const blokSukses = sumber.slice(awalSukses, akhirSukses);
  assert.ok(!blokSukses.includes('<Alerts'), 'cabang sukses tidak boleh memakai <Alerts> auto-hide');
  assert.equal((blokSukses.match(/infoSukses\.pesan/g) || []).length, 1);
  assert.match(sumber, /prosesKirimAktivasi\(\{/);
  assert.match(sumber, /KETERANGAN_SANDI_BARU/);
});

test('periksaSandiBaru menyamai urutan dan pesan backend (src/helpers/sandi.js) tanpa kata Anda', () => {
  assert.equal(periksaSandiBaru(null), 'Sandi baru wajib diisi.');
  assert.equal(periksaSandiBaru(''), 'Sandi baru minimal 8 karakter.');
  assert.equal(periksaSandiBaru('abc1234'), 'Sandi baru minimal 8 karakter.');
  assert.equal(periksaSandiBaru(`${'a'.repeat(72)}1`), 'Sandi baru terlalu panjang (maksimal 72 karakter; huruf beraksen dan emoji dihitung lebih dari satu).');
  // 25 huruf 'é' (2 byte UTF-8) = 50 byte, 37 huruf 'é' + '1' = 75 byte > 72 byte walau panjang karakter 38
  assert.equal(periksaSandiBaru(`${'é'.repeat(37)}1`), 'Sandi baru terlalu panjang (maksimal 72 karakter; huruf beraksen dan emoji dihitung lebih dari satu).');
  assert.equal(periksaSandiBaru('abcdefgh'), 'Sandi baru harus memuat huruf dan angka.');
  assert.equal(periksaSandiBaru('12345678'), 'Sandi baru harus memuat huruf dan angka.');
  // Huruf non-ASCII (\p{L}) + angka diterima
  assert.equal(periksaSandiBaru('café1234'), null);
  assert.equal(periksaSandiBaru('Sandi123'), null);
  assert.equal(periksaSandiBaru(`${'a'.repeat(71)}1`), null);

  for (const pesan of [
    periksaSandiBaru(null),
    periksaSandiBaru('a1'),
    periksaSandiBaru(`${'a'.repeat(72)}1`),
    periksaSandiBaru('abcdefgh'),
    KETERANGAN_SANDI_BARU,
  ]) {
    assert.doesNotMatch(pesan, /\banda\b/i);
  }
});

test('bacaPesanGalatAktivasi memprioritaskan msg server lalu message lalu cadangan', () => {
  assert.equal(
    bacaPesanGalatAktivasi({ response: { data: { msg: 'Sandi ditolak server', message: 'Lain' } } }),
    'Sandi ditolak server',
  );
  assert.equal(
    bacaPesanGalatAktivasi({ response: { data: { message: 'Pesan cadangan server' } } }),
    'Pesan cadangan server',
  );
  assert.equal(
    bacaPesanGalatAktivasi(new Error('Network Error')),
    'Terjadi kesalahan saat aktivasi akun.',
  );
});
