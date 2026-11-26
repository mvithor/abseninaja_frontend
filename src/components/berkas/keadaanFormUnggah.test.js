import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { harusInisialisasiFormEdit } from './keadaanFormUnggah.js';

describe('harusInisialisasiFormEdit', () => {
  it('mengembalikan true sekali saat data pertama kali datang untuk sebuah id', () => {
    assert.equal(
      harusInisialisasiFormEdit({
        idSaatIni: 'prestasi-1',
        idTerinisialisasi: null,
        dataTersedia: true,
        dataId: 'prestasi-1',
      }),
      true
    );
  });

  it('mengembalikan false saat refetch atau muat ulang pada id yang sama agar isian dan berkas tidak tertimpa', () => {
    assert.equal(
      harusInisialisasiFormEdit({
        idSaatIni: 'prestasi-1',
        idTerinisialisasi: 'prestasi-1',
        dataTersedia: true,
        dataId: 'prestasi-1',
      }),
      false
    );
  });

  it('mengembalikan true saat berpindah ke id lain dan data untuk id baru sudah tiba', () => {
    assert.equal(
      harusInisialisasiFormEdit({
        idSaatIni: 'prestasi-2',
        idTerinisialisasi: 'prestasi-1',
        dataTersedia: true,
        dataId: 'prestasi-1',
      }),
      false
    );

    assert.equal(
      harusInisialisasiFormEdit({
        idSaatIni: 'prestasi-2',
        idTerinisialisasi: 'prestasi-1',
        dataTersedia: true,
        dataId: 'prestasi-2',
      }),
      true
    );
  });

  it('mengembalikan false bila data belum tersedia atau id kosong', () => {
    assert.equal(
      harusInisialisasiFormEdit({
        idSaatIni: 'prestasi-1',
        idTerinisialisasi: null,
        dataTersedia: false,
      }),
      false
    );
    assert.equal(
      harusInisialisasiFormEdit({
        idSaatIni: '',
        idTerinisialisasi: null,
        dataTersedia: true,
      }),
      false
    );
  });
});
