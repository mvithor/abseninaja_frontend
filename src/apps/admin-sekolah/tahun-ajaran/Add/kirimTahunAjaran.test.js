import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OPSI_MUTASI_TAHUN_AJARAN,
  PESAN_BAWAAN_TAMBAH_TAHUN_AJARAN,
  PESAN_TAHUN_AJARAN_HASIL_TIDAK_PASTI,
  pesanGalatTahunAjaran,
  tahunAjaranTerkunci,
} from './kirimTahunAjaran.js';

describe('tahunAjaranTerkunci', () => {
  it('terbuka hanya bila tidak mengirim, belum berhasil, dan belum diklik', () => {
    assert.equal(tahunAjaranTerkunci(), false);
    assert.equal(tahunAjaranTerkunci({ sedangMengirim: true }), true);
    assert.equal(tahunAjaranTerkunci({ sudahBerhasil: true }), true);
    assert.equal(tahunAjaranTerkunci({ kunciKirim: true }), true);
  });
});

describe('pesanGalatTahunAjaran', () => {
  it('putus jaringan dan 5xx tanpa badan: hasil belum pasti', () => {
    assert.deepEqual(pesanGalatTahunAjaran(new Error('Network Error')), {
      tidakPasti: true, pesan: PESAN_TAHUN_AJARAN_HASIL_TIDAK_PASTI,
    });
    assert.equal(pesanGalatTahunAjaran({ response: { status: 502, data: '<html>' } }).tidakPasti, true);
  });

  it('5xx dengan badan JSON memakai pesan server', () => {
    assert.deepEqual(pesanGalatTahunAjaran({ response: { status: 500, data: { msg: 'Internal Server Error' } } }), {
      tidakPasti: false, pesan: 'Internal Server Error',
    });
  });

  it('urutan errors[] (teks/objek), msg, message, bawaan', () => {
    const r = (data) => pesanGalatTahunAjaran({ response: { status: 400, data } }).pesan;
    assert.equal(r({ errors: ['a', { msg: 'b' }, { message: 'c' }, 5], msg: 'x' }), 'a, b, c');
    assert.equal(r({ errors: [], msg: 'Sudah ada', message: 'y' }), 'Sudah ada');
    assert.equal(r({ message: 'Hanya message' }), 'Hanya message');
    assert.equal(r({}), PESAN_BAWAAN_TAMBAH_TAHUN_AJARAN);
  });
});

describe('TahunAjaranForm memakai prop SubmitButton yang benar (B4)', () => {
  const kode = readFileSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), 'TahunAjaranForm.jsx'),
    'utf8',
  );
  it('isLoading dari kunci, bukan prop loading yang diabaikan', () => {
    assert.ok(kode.includes('<SubmitButton isLoading={tampilTerkunci}>'));
    assert.ok(!/<SubmitButton[^>]*\sloading=/.test(kode));
    assert.equal(OPSI_MUTASI_TAHUN_AJARAN.networkMode, 'always');
    assert.ok(kode.includes('...OPSI_MUTASI_TAHUN_AJARAN,'));
    assert.equal((kode.match(/if \(terkunci\(\)\) return;/g) || []).length, 2);
  });
});
