import test from 'node:test';
import assert from 'node:assert/strict';
import { tentukanTampilanAktivasi } from './aktivasi.js';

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
