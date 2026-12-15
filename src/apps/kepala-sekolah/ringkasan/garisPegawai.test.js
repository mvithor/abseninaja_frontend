// Garis 7 hari kehadiran guru dan pegawai pada kartu Ringkasan (K3-D). Data contoh hanya di berkas uji ini.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { garisPegawai, persenHadirPegawai } from './aturanK1.js';

const blok = (wajib, hadir, terlambat = 0, belum = 0) => ({ wajib, hadir, terlambat, izin: 0, sakit: 0, belum_tercatat: belum });
const titik = (tanggal, guru, staf, libur = false) => ({ tanggal, libur, guru, staf });

describe('persenHadirPegawai', () => {
  it('guru dan staf digabung; terlambat dihitung hadir (hadir server tidak memuat terlambat)', () => {
    assert.equal(persenHadirPegawai(titik('d', blok(3, 2, 1), blok(1, 1))), 100);
    assert.equal(persenHadirPegawai(titik('d', blok(8, 5, 1, 2), blok(2, 2))), 80);
  });

  it('libur (angka null), tanpa wajib, atau belum tercatat seluruhnya: null, bukan 0', () => {
    assert.equal(persenHadirPegawai(titik('d', null, null, true)), null);
    assert.equal(persenHadirPegawai(titik('d', blok(0, 0), blok(0, 0))), null);
    assert.equal(persenHadirPegawai(titik('d', blok(3, 0, 0, 3), blok(1, 0, 0, 1))), null);
    assert.equal(persenHadirPegawai(undefined), null);
  });

  it('satu kelompok kosong: kelompok lain tetap dihitung', () => {
    assert.equal(persenHadirPegawai(titik('d', blok(4, 3), null)), 75);
  });
});

describe('garisPegawai', () => {
  const T = [
    titik('2027-01-20', blok(4, 4), blok(1, 1)),
    titik('2027-01-21', null, null, true),
    titik('2027-01-22', blok(4, 3), blok(1, 1)),
    titik('2027-01-23', blok(4, 0, 0, 4), blok(1, 0, 0, 1)),
    titik('2027-01-24', blok(4, 2, 1), blok(1, 1)),
    titik('2027-01-25', blok(4, 4), blok(1, 1)),
  ];

  it('hari sebelum hari ini yang punya angka, lalu angka hari ini; selisih dari hari tercatat terakhir', () => {
    const g = garisPegawai(T, '2027-01-25', 90);
    assert.deepEqual(g.nilai, [100, 80, 80, 90]);
    assert.equal(g.sebelum, '2027-01-24');
    assert.equal(g.terakhir, 80);
    assert.equal(g.selisih, 10);
  });

  it('tanpa angka hari ini (libur atau belum ada): hanya hari lalu, selisih null', () => {
    const g = garisPegawai(T, '2027-01-25', null);
    assert.deepEqual(g.nilai, [100, 80, 80]);
    assert.equal(g.selisih, null);
    assert.equal(g.terakhir, 80);
  });

  it('paling banyak 7 titik; tanpa titik: nilai kosong', () => {
    const banyak = Array.from({ length: 12 }, (_, i) => titik(`2027-01-${String(i + 1).padStart(2, '0')}`, blok(4, 4), blok(1, 1)));
    assert.equal(garisPegawai(banyak, '2027-01-25', 100).nilai.length, 7);
    assert.deepEqual(garisPegawai([], '2027-01-25', null).nilai, []);
    assert.deepEqual(garisPegawai(undefined, '2027-01-25', null).nilai, []);
  });

  it('titik tren null atau bukan objek dilewati tanpa merusak garis', () => {
    const g = garisPegawai([null, undefined, titik('2027-01-24', blok(4, 4), blok(1, 1))], '2027-01-25', 100);
    assert.deepEqual(g.nilai, [100, 100]);
    assert.equal(g.sebelum, '2027-01-24');
  });
});
