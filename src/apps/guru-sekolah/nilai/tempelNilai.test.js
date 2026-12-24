import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { susunTempel } from './tempelNilai.js';

const kolom = [{ id: 'k1', nama: 'Tugas 1', maks: 100 }, { id: 'k2', nama: 'Tugas 2', maks: 20 }];
const baris = [
  { siswa_id: 'a', nama: 'Ani Lestari', nilai_per_sesi: { k1: 70 }, bisa_diisi: { k1: true, k2: true } },
  { siswa_id: 'b', nama: 'Budi', nilai_per_sesi: {}, bisa_diisi: { k1: true, k2: false } },
];
const ringkas = (h) => h.isi.map((s) => [s.muridId, s.kolomId, s.lama, s.baru]);

describe('tempel dari Excel', () => {
  it('menurut urutan daftar; sel kosong dilewati', () => {
    const h = susunTempel({ teks: '80\t15\r\n\t\r\n', baris, kolom, mulai: 'k1' });
    assert.equal(h.pakaiNama, false);
    assert.deepEqual(ringkas(h), [['a', 'k1', 70, 80], ['a', 'k2', null, 15]]);
  });

  it('cocok nama bila kolom pertama berisi nama; nama asing disebut', () => {
    const h = susunTempel({ teks: 'budi\t60\nANI  LESTARI\t90\nCici\t50', baris, kolom, mulai: 'k1' });
    assert.equal(h.pakaiNama, true);
    assert.deepEqual(ringkas(h), [['b', 'k1', null, 60], ['a', 'k1', 70, 90]]);
    assert.deepEqual(h.salah, ['Cici: tidak ada di daftar murid']);
  });

  it('sel terkunci, angka tidak sah, dan kelebihan baris atau kolom dihitung, tidak diisi', () => {
    const h = susunTempel({ teks: '101\t21\n50\t10\n40', baris, kolom, mulai: 'k1' });
    assert.deepEqual(ringkas(h), [['b', 'k1', null, 50]]);
    assert.equal(h.salah.length, 2);
    assert.equal(h.terkunci, 1);
    assert.equal(h.terpotong, 1);
  });

  it('dua murid senama tidak ditebak', () => {
    const kembar = [baris[0], { ...baris[1], nama: 'Ani Lestari' }];
    const h = susunTempel({ teks: 'Ani Lestari\t80', baris: kembar, kolom, mulai: 'k1' });
    assert.deepEqual(h.isi, []);
    assert.match(h.salah[0], /lebih dari satu/);
  });
});
