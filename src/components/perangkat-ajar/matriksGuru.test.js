import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cocokPenyaring, susunMatriks } from './matriksGuru.js';
import { KATEGORI } from './statusGuru.js';

const SEKARANG = new Date('2026-12-16T03:00:00Z');
const dok = (kode, label, lebih = {}) => ({
  id: `${kode}`, jenis: { kode, label }, status: 'belum_unggah', terkunci: false, kunci_dibuka: null, draf: null,
  deadline: null, versi_terakhir: 0, ...lebih,
});
const DATA = [
  { id: 1, mapel: { nama: 'Informatika' }, kelas: { nama: 'X RPL 1' }, dokumen: [
    dok('silabus', 'Silabus', { status: 'disetujui', versi_terakhir: 2, deadline: '2026-12-10T16:59:00Z' }),
    dok('cp', 'Capaian Pembelajaran (CP)', { deadline: '2026-12-20T16:59:00Z' }),
  ] },
  { id: 2, mapel: { nama: 'Matematika' }, kelas: { nama: 'X RPL 2' }, dokumen: [
    dok('silabus', 'Silabus', { status: 'menunggu_validasi', versi_terakhir: 1, deadline: '2026-12-12T16:59:00Z' }),
    dok('cp', 'Capaian Pembelajaran (CP)', { terkunci: true, deadline: '2026-12-01T16:59:00Z' }),
  ] },
];

describe('susunMatriks', () => {
  it('kolom per penugasan dengan pecahan x/y diunggah, baris per jenis menurut urutan kemunculan', () => {
    const m = susunMatriks(DATA, { q: '', penyaring: 'semua' }, SEKARANG);
    assert.deepEqual(m.kolom.map((k) => [k.judul, k.sub]), [
      ['Informatika', 'X RPL 1 · 1/2 diunggah'], ['Matematika', 'X RPL 2 · 1/2 diunggah'],
    ]);
    assert.deepEqual(m.baris.map((b) => b.kode), ['silabus', 'cp']);
    assert.deepEqual(m.baris[0].sel.map((s) => s.kategori), [KATEGORI.DISETUJUI, KATEGORI.MENUNGGU]);
    assert.deepEqual(m.baris[1].sel.map((s) => s.kategori), [KATEGORI.BELUM_UNGGAH, KATEGORI.TERKUNCI]);
  });

  it('tenggat baris = tenggat paling awal dari sel yang punya tenggat; tanpa tenggat: null', () => {
    const m = susunMatriks(DATA, { q: '', penyaring: 'semua' }, SEKARANG);
    assert.equal(m.baris[0].tenggat, '2026-12-10T16:59:00Z');
    const tanpa = susunMatriks([{ ...DATA[0], dokumen: [dok('kktp', 'KKTP')] }], { q: '', penyaring: 'semua' }, SEKARANG);
    assert.equal(tanpa.baris[0].tenggat, null);
  });

  it('sel yang tidak cocok penyaring ditandai redup, bukan dibuang', () => {
    const m = susunMatriks(DATA, { q: '', penyaring: 'terkunci' }, SEKARANG);
    assert.deepEqual(m.baris[1].sel.map((s) => s.cocok), [false, true]);
    assert.equal(m.adaYangCocok, true);
  });

  it('pencarian mencocokkan jenis, mapel, atau kelas', () => {
    assert.equal(susunMatriks(DATA, { q: 'matematika', penyaring: 'semua' }, SEKARANG).baris[0].sel[0].cocok, false);
    assert.equal(susunMatriks(DATA, { q: 'matematika', penyaring: 'semua' }, SEKARANG).baris[0].sel[1].cocok, true);
    assert.equal(susunMatriks(DATA, { q: 'zzzz', penyaring: 'semua' }, SEKARANG).adaYangCocok, false);
  });

  it('penugasan tanpa jenis tertentu menghasilkan sel kosong', () => {
    const m = susunMatriks([DATA[0], { ...DATA[1], dokumen: [DATA[1].dokumen[0]] }], { q: '', penyaring: 'semua' }, SEKARANG);
    assert.equal(m.baris[1].sel[1], null);
  });
});

describe('cocokPenyaring', () => {
  it('belum_unggah tidak memuat terkunci', () => {
    assert.equal(cocokPenyaring(KATEGORI.TERKUNCI, 'belum_unggah'), false);
    assert.equal(cocokPenyaring(KATEGORI.BELUM_UNGGAH, 'belum_unggah'), true);
    assert.equal(cocokPenyaring(KATEGORI.KUNCI_DIBUKA, 'belum_unggah'), true);
    assert.equal(cocokPenyaring(KATEGORI.DRAF_BELUM_DIKIRIM, 'belum_unggah'), true);
    assert.equal(cocokPenyaring(KATEGORI.DRAF_PERBAIKAN, 'perlu_revisi'), true);
    assert.equal(cocokPenyaring(KATEGORI.MENUNGGU, 'semua'), true);
  });
});
