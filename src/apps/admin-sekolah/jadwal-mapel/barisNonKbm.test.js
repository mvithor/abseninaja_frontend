import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { susunNonKbmHari } from './barisNonKbm.js';

const waktu = (id, hari_id, jam_mulai, kategori_waktu) => ({ id, hari_id, jam_mulai, kategori_waktu });
const WAKTU = [
  waktu(13, 1, '09:15', 'Istirahat'), waktu(11, 1, '07:00', 'Upacara'), waktu(12, 1, '07:45', 'KBM'),
  waktu(23, 2, '09:15', 'Istirahat'),
];
const id = (isi) => susunNonKbmHari({ hari: { id: 1 }, waktu: WAKTU, ...isi }).map((b) => b.waktu_id);

describe('baris jam bukan pelajaran', () => {
  it('hanya jam bukan KBM milik hari itu, urut jam mulai, tanpa guru dan mapel', () => {
    assert.deepEqual(susunNonKbmHari({ hari: { id: 1 }, waktu: WAKTU }), [
      { hari_id: 1, waktu_id: 11, offering_id: null, guru_id: null },
      { hari_id: 1, waktu_id: 13, offering_id: null, guru_id: null },
    ]);
  });

  it('yang sudah tersimpan atau sudah diisi sendiri dilewati, apa pun jenis idnya', () => {
    assert.deepEqual(id({ terpakai: new Set(['11']) }), [13]);
    assert.deepEqual(id({ dipilih: ['', 13] }), [11]);
    assert.deepEqual(id({ terpakai: new Set(['11']), dipilih: ['13'] }), []);
  });

  it('tanpa hari atau daftar waktu: kosong', () => {
    assert.deepEqual(susunNonKbmHari({ waktu: WAKTU }), []);
    assert.deepEqual(susunNonKbmHari({ hari: { id: 1 } }), []);
  });

  it('form Jadwal Pelajaran dan dialog Beban Mengajar memakai modul ini', () => {
    const baca = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
    assert.match(baca('./Add/JadwalMapelForm.jsx'), /susunNonKbmHari\(\{/);
    assert.match(baca('../../waka-kurikulum/beban/aturanBeban.js'), /susunNonKbmHari\(\{/);
  });
});
