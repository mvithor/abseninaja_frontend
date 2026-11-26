import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  PESAN_SUKSES_APLIKASI,
  PESAN_SUKSES_WEB,
  adalahTokenAktivasiValid,
  buatUrlFormAktivasi,
  infoSuksesAktivasi,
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
  assert.match(sumber, /buatUrlFormAktivasi\(token\)/);
  assert.match(sumber, /adalahTokenAktivasiValid\(token\)/);
  assert.match(sumber, /enabled:\s*tokenValid\s*&&\s*!mutation\.isSuccess/);
  assert.match(sumber, /refetchOnWindowFocus:\s*false/);
  assert.match(sumber, /refetchOnReconnect:\s*false/);
  assert.match(sumber, /const tampilan = tentukanTampilanAktivasi\(/);
  assert.match(sumber, /if\s*\(tampilan === 'sukses'\)/);
  assert.match(sumber, /infoSuksesAktivasi\(pathname\)/);
  // Cabang sukses tidak memakai <Alerts> auto-hide dan hanya menampilkan pesan satu kali
  const awalSukses = sumber.indexOf("if (tampilan === 'sukses')");
  const akhirSukses = sumber.indexOf("if (tampilan === 'memuat')", awalSukses);
  const blokSukses = sumber.slice(awalSukses, akhirSukses);
  assert.ok(!blokSukses.includes('<Alerts'), 'cabang sukses tidak boleh memakai <Alerts> auto-hide');
  assert.equal((blokSukses.match(/infoSukses\.pesan/g) || []).length, 1);
});
