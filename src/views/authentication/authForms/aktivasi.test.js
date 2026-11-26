import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN_SUKSES_APLIKASI,
  PESAN_SUKSES_WEB,
  infoSuksesAktivasi,
  tentukanTampilanAktivasi,
} from './aktivasi.js';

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
