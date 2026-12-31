// Rata-rata nilai guru harus sama dengan LAD: eksak, sekali dibulatkan di akhir.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rataKategori, rataKelas } from './rataRata.js';

const skor = (...daftar) => daftar.map((s) => ({ skor: s }));

describe('rata-rata kategori', () => {
  it('1 dari 3 dan 2 dari 3 menjadi 50, bukan 49,99; hasil lain ke bawah dua desimal', () => {
    assert.equal(rataKategori([{ skor: 1, maks: 3 }, { skor: 2, maks: 3 }]).rata, 50);
    assert.equal(rataKategori([{ skor: 2, maks: 3 }]).rata, 66.66);
    assert.equal(rataKategori(skor(80, 85, 85)).rata, 83.33);
  });

  it('maks bukan 100 disetarakan; maks kosong = 100', () => {
    assert.equal(rataKategori([{ skor: 15, maks: 20 }, { skor: 85, maks: null }]).rata, 80);
    assert.equal(rataKategori([{ skor: 150, maks: 200 }]).rata, 75);
  });

  it('kosong tidak dihitung, 0 dihitung, teks isian diterima', () => {
    assert.deepEqual(rataKategori(skor(null, '', undefined)), { rata: null, n: 0 });
    assert.deepEqual([rataKategori(skor(0, null, '100')).rata, rataKategori(skor(0, null, '100')).n], [50, 2]);
    assert.equal(rataKategori(skor(0)).rata, 0);
    assert.equal(rataKategori([]).rata, null);
  });

  it('skor di atas maks, maks 0, dan isian tidak sah tidak dihitung', () => {
    const hasil = rataKategori([{ skor: 101 }, { skor: 21, maks: 20 }, { skor: 0, maks: 0 }, { skor: '7,5' }, { skor: -1 }, { skor: 90 }]);
    assert.deepEqual([hasil.rata, hasil.n], [90, 1]);
  });

  it('tanpa tanda KKTP, juga bila KKTP semua penilaiannya sama', () => {
    assert.deepEqual(rataKategori([{ skor: 14, maks: 20, kktp: 15 }, { skor: 70, kktp: 75 }]), { rata: 70, n: 2 });
  });
});

describe('rata-rata kelas satu penilaian', () => {
  it('satu desimal setengah ke atas; kosong tidak dihitung, 0 dihitung', () => {
    assert.equal(rataKelas([83, 84, 84]), 83.7);
    assert.equal(rataKelas([75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 75, 76]), 75.1);
    assert.equal(rataKelas([0, null, '', '90']), 45);
    assert.equal(rataKelas([null]), null);
  });

  it('memakai maks penilaian: skor di atasnya tidak dihitung', () => {
    assert.equal(rataKelas([15, 20, 21], { maks: 20 }), 17.5);
    assert.equal(rataKelas([150], { maks: 200 }), 150);
    assert.equal(rataKelas([150]), null);
    assert.equal(rataKelas([0], { maks: 0 }), null);
  });
});
