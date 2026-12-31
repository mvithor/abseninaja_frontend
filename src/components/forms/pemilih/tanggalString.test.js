import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { nilaiUntukInduk, selaraskanTanggal } from './useTanggalString.js';
import { ymdKeTanggal } from './formatPemilih.js';

const tidakSah = () => new Date('31/02/2026');

describe('nilaiUntukInduk: induk hanya melihat string', () => {
  it('Date sah menjadi YYYY-MM-DD, null dan Invalid Date menjadi string kosong', () => {
    assert.equal(nilaiUntukInduk(new Date(2026, 2, 5)), '2026-03-05');
    assert.equal(nilaiUntukInduk(null), '');
    assert.equal(nilaiUntukInduk(undefined), '');
    assert.equal(nilaiUntukInduk(tidakSah()), '');
  });
});

describe('selaraskanTanggal: nilai tidak sah dipertahankan untuk pemilih', () => {
  it('Invalid Date lokal dengan induk kosong tetap Invalid Date (pemilih menampilkan galat)', () => {
    const lokal = tidakSah();
    const hasil = selaraskanTanggal(lokal, '');
    assert.equal(hasil.selaras, true);
    assert.equal(hasil.tanggal, lokal);
    assert.ok(Number.isNaN(hasil.tanggal.getTime()));
  });

  it('null lokal dengan induk kosong tetap null', () => {
    const hasil = selaraskanTanggal(null, '');
    assert.deepEqual(hasil, { selaras: true, tanggal: null });
  });

  it('referensi Date lokal yang sama dikembalikan antar pemanggilan (stabil)', () => {
    const lokal = new Date(2026, 2, 5);
    assert.equal(selaraskanTanggal(lokal, '2026-03-05').tanggal, lokal);
    assert.equal(selaraskanTanggal(lokal, '2026-03-05').tanggal, lokal);
  });

  it('induk mengubah nilai dari luar: nilai lokal diganti dari string induk', () => {
    const hasil = selaraskanTanggal(new Date(2026, 2, 5), '2026-04-10');
    assert.equal(hasil.selaras, false);
    assert.equal(nilaiUntukInduk(hasil.tanggal), '2026-04-10');
  });

  it('induk mengosongkan nilai sah dari luar: nilai lokal menjadi null', () => {
    const hasil = selaraskanTanggal(new Date(2026, 2, 5), '');
    assert.deepEqual(hasil, { selaras: false, tanggal: null });
  });

  it('string induk yang tidak berbentuk tanggal dianggap kosong dan tidak membuat putaran tanpa akhir', () => {
    assert.equal(selaraskanTanggal(null, 'abc').selaras, true);
    assert.equal(selaraskanTanggal(null, undefined).selaras, true);
  });

  it('string induk berawalan ISO dinormalkan sehingga tetap selaras', () => {
    const lokal = ymdKeTanggal('2026-03-05');
    assert.equal(selaraskanTanggal(lokal, '2026-03-05T00:00:00').selaras, true);
  });

  it('kontrol positif: pemetaan lama (nilai induk langsung menjadi value) kehilangan Invalid Date', () => {
    const lama = ymdKeTanggal(nilaiUntukInduk(tidakSah()));
    assert.equal(lama, null);
    assert.notEqual(selaraskanTanggal(tidakSah(), '').tanggal, null);
  });
});
