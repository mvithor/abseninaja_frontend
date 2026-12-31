import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  antreanKelas, galatLanjut, keteranganNilai, tugasBerikutnya, urutanKelas,
} from './antreanNilai.js';
import { gabungTugas } from './kelompokTugas.js';

const baris = (id, kelas, submitted, graded, lain = {}) => ({
  id, judul: 'Latihan', offering_id: `o-${id}`, status: 'PUBLISHED', submission_mode: 'FILE', due_at: '2027-01-25T16:00:00Z',
  jadwal: { kelas, mata_pelajaran: 'Matematika', mata_pelajaran_id: 'm' }, metrics: { submissions_submitted: submitted, submissions_graded: graded }, ...lain,
});

describe('antrean menilai', () => {
  it('kelas yang dibuka lebih dulu, lalu yang menunggu, lalu yang punya pengumpulan; kelas kosong dilewati', () => {
    const [g] = gabungTugas([baris('a', 'X A', 2, 0), baris('b', 'X B', 0, 0), baris('c', 'X C', 3, 3), baris('d', 'X D', 4, 1)]);
    assert.deepEqual(urutanKelas(g, 'a'), ['a', 'd', 'c']);
    assert.deepEqual(urutanKelas(null, 'a'), ['a']);
  });

  it('hanya yang mengumpulkan dan belum bernilai; murid yang dibuka paling depan walau sudah bernilai', () => {
    const murid = [
      { id: 's1', submitted_at: 'x', angka: null }, { id: 's2', submitted_at: 'x', angka: 0 },
      { id: 's3', submitted_at: null, angka: null }, { id: 's4', submitted_at: 'x', angka: null },
    ];
    assert.deepEqual(antreanKelas(murid), ['s1', 's4']);
    assert.deepEqual(antreanKelas(murid, 's2'), ['s2', 's1', 's4']);
    assert.deepEqual(antreanKelas(murid, 's4'), ['s4', 's1']);
    assert.deepEqual(antreanKelas(murid, 'bukan'), ['s1', 's4']);
  });

  it('keterangan dan galat nilai', () => {
    assert.deepEqual(keteranganNilai('', { kkm: 75, maks: 100 }), { teks: 'Bebas diisi, 0 sampai 100.', bawah: false });
    assert.deepEqual(keteranganNilai('101', { kkm: 75, maks: 100 }), { teks: 'Isi bilangan 0 sampai 100.', bawah: true });
    assert.deepEqual(keteranganNilai('74', { kkm: 75 }), { teks: 'Di bawah KKTP 75.', bawah: true });
    assert.deepEqual(keteranganNilai('75', { kkm: 75 }), { teks: 'Sudah mencapai KKTP 75.', bawah: false });
    assert.deepEqual(keteranganNilai('10'), { teks: '', bawah: false });
    assert.equal(galatLanjut(' '), 'Isi nilainya dulu, atau tekan Lewati.');
    assert.equal(galatLanjut('21', 20), 'Isi bilangan 0 sampai 20.');
    assert.equal(galatLanjut('0'), '');
  });

  it('tugas berikutnya: terbit, masih menunggu, dan bukan tugas yang baru dinilai', () => {
    const grup = gabungTugas([
      baris('a', 'X A', 2, 0), baris('b', 'X B', 1, 0),
      baris('c', 'X A', 1, 0, { judul: 'Lain', due_at: '2027-01-30T16:00:00Z' }),
      baris('d', 'X A', 5, 0, { judul: 'Arsip', status: 'ARCHIVED' }),
    ]);
    assert.deepEqual(tugasBerikutnya(grup, 'b'), { judul: 'Lain', perlu: 1, mode: 'FILE', id: 'c' });
    assert.equal(tugasBerikutnya(gabungTugas([baris('a', 'X A', 2, 0)]), 'a'), null);
  });
});
