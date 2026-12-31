import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { susunTempel } from './tempelNilai.js';

const kolom = [{ id: 'k1', nama: 'Tugas 1', maks: 100 }, { id: 'k2', nama: 'Tugas 2', maks: 20 }, { id: 'k3', nama: 'Tugas 3', maks: 100 }];
const bisa = { k1: true, k2: true, k3: true };
const baris = [
  { siswa_id: 'a', nama: 'Aisyah', nilai_per_sesi: { k1: 70 }, bisa_diisi: bisa },
  { siswa_id: 'b', nama: 'Budi', nilai_per_sesi: {}, bisa_diisi: { ...bisa, k2: false } },
];
const tempel = (teks, cara, lain = {}) => susunTempel({ teks, baris, kolom, mulai: 'k1', cara, ...lain });
const ringkas = (h) => h.isi.map((s) => [s.muridId, s.kolomId, s.baru]);

describe('tempel dari Excel: cara dipilih guru', () => {
  it('belum memilih cara: tidak ada yang bisa masuk', () => {
    assert.deepEqual(tempel('80\n90', '').isi, []);
  });

  it('urutan: angka saja; sel kosong dilewati', () => {
    const h = tempel('80\t15\r\n\t\r\n', 'urutan');
    assert.deepEqual(ringkas(h), [['a', 'k1', 80], ['a', 'k2', 15]]);
    assert.deepEqual(h.salah, []);
  });

  it('urutan: tempelan kelas lain dengan nama ditolak seluruhnya, angkanya tidak bergeser ke kolom sebelah', () => {
    const h = tempel('Dimas\t80\nEka\t90', 'urutan');
    assert.deepEqual(h.isi, []);
    assert.match(h.salah[0], /Baris 1: "Dimas" bukan angka/);
    assert.match(h.salah[1], /Baris 2: "Eka"/);
  });

  it('urutan: baris judul kolom dan nomor urut ditolak seluruhnya', () => {
    assert.deepEqual(tempel('Tugas 1\tTugas 2\n80\t10\n75\t9', 'urutan').isi, []);
    const nomor = tempel('1\t80\n2\t90', 'urutan');
    assert.deepEqual(nomor.isi, []);
    assert.match(nomor.salah[0], /nomor urut/);
    assert.match(tempel('80\n90\n70', 'urutan').salah[0], /3 baris, daftar hanya 2 murid/);
  });

  it('nama: baris tidak cocok ditolak dengan sebutan, baris lain tetap masuk ke murid yang benar', () => {
    const h = tempel('Nama\tTugas 1\nbudi\t60\nCici\t50\nAISYAH\t90\n\t40', 'nama');
    assert.deepEqual(ringkas(h), [['b', 'k1', 60], ['a', 'k1', 90]]);
    assert.deepEqual(h.salah, [
      'Baris 1, "Nama": tidak ada di daftar murid', 'Baris 3, "Cici": tidak ada di daftar murid', 'Baris 5: nama kosong',
    ]);
  });

  it('nama: No | Nama | Nilai tidak memasukkan apa pun dan memberi petunjuk', () => {
    const h = tempel('1\tAisyah\t80\n2\tBudi\t90', 'nama');
    assert.deepEqual(h.isi, []);
    assert.match(h.salah.at(-1), /kolom kedua/);
  });

  it('nama: ditempel dua kali atau murid senama tidak ditebak', () => {
    assert.deepEqual(tempel('Budi\t60\nBudi\t70\nBudi\t80', 'nama').isi, []);
    const kembar = susunTempel({ teks: 'Aisyah\t80', baris: [baris[0], { ...baris[1], nama: 'Aisyah' }], kolom, mulai: 'k1', cara: 'nama' });
    assert.deepEqual(kembar.isi, []);
    assert.match(kembar.salah[0], /lebih dari satu/);
  });

  it('sel terkunci dan angka tidak sah dihitung, tidak diisi', () => {
    const h = tempel('101\t21\n50\t10', 'urutan');
    assert.deepEqual(ringkas(h), [['b', 'k1', 50]]);
    assert.equal(h.salah.length, 2);
    assert.equal(h.terkunci, 1);
  });

  it('kolom awal yang sudah tidak ada: tidak ada yang masuk ke kolom lain', () => {
    assert.deepEqual(tempel('80\t15', 'urutan', { mulai: 'hilang' }).isi, []);
    assert.deepEqual(tempel('Budi\t60', 'nama', { mulai: '' }).isi, []);
  });

  it('nilai lama di pratinjau mengikuti isian layar yang belum disimpan', () => {
    const [s] = tempel('90', 'urutan', { sekarang: () => ({ teks: '75', berubah: true }) }).isi;
    assert.deepEqual([s.lama, s.belumDisimpan], ['75', true]);
    assert.equal(tempel('90', 'urutan').isi[0].lama, 70);
  });
});
