// Pemetaan tahun ajaran dari tiga sumber Arsip (rekap, ekskul, perangkat ajar) ke satu bentuk.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  gabungTahun, labelTahun, petakanTahunAjaran, rencanaTahun,
} from './tahunArsip.js';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';

describe('petakanTahunAjaran', () => {
  it('membaca is_aktif (rekap, ekskul) dan aktif (perangkat ajar) menjadi satu bentuk', () => {
    assert.deepEqual(petakanTahunAjaran({ id: A, nama: '2026/2027', is_aktif: true }), { id: A, nama: '2026/2027', aktif: true });
    assert.deepEqual(petakanTahunAjaran({ id: A, nama: '2026/2027', aktif: true, jumlah: 3 }), { id: A, nama: '2026/2027', aktif: true });
    assert.deepEqual(petakanTahunAjaran({ id: B, nama: '2025/2026', is_aktif: false }), { id: B, nama: '2025/2026', aktif: false });
    assert.deepEqual(petakanTahunAjaran({ id: B, nama: '2025/2026', aktif: false }), { id: B, nama: '2025/2026', aktif: false });
  });

  it('tanpa id yang sah atau bukan objek: null; nama kosong menjadi strip', () => {
    assert.equal(petakanTahunAjaran(null), null);
    assert.equal(petakanTahunAjaran('x'), null);
    assert.equal(petakanTahunAjaran({ nama: '2026/2027' }), null);
    assert.equal(petakanTahunAjaran({ id: '  ', nama: 'x' }), null);
    assert.deepEqual(petakanTahunAjaran({ id: A }), { id: A, nama: '-', aktif: false });
  });

  it('hanya true yang berarti aktif; nilai lain (string, angka, kosong) tidak', () => {
    assert.equal(petakanTahunAjaran({ id: A, nama: 'x', is_aktif: 'true' }).aktif, false);
    assert.equal(petakanTahunAjaran({ id: A, nama: 'x', aktif: 1 }).aktif, false);
    assert.equal(petakanTahunAjaran({ id: A, nama: 'x' }).aktif, false);
  });
});

describe('gabungTahun', () => {
  it('menyatukan tiga daftar tanpa ganda, aktif bila salah satu sumber menyebutnya aktif, terbaru di atas', () => {
    const hasil = gabungTahun(
      [{ id: A, nama: '2026/2027', is_aktif: true }, { id: B, nama: '2025/2026', is_aktif: false }],
      [{ id: A, nama: '2026/2027', is_aktif: true }],
      [{ id: B, nama: '2025/2026', aktif: false, jumlah: 2 }, { id: C, nama: '2024/2025', aktif: false, jumlah: 1 }],
    );
    assert.deepEqual(hasil.map((t) => [t.id, t.aktif]), [[A, true], [B, false], [C, false]]);
  });

  it('bentuk menyimpang tidak melempar: dibuang', () => {
    assert.deepEqual(gabungTahun(undefined, null, 'x', [null, 3, {}]), []);
  });

  it('urutan nama menurun walau sumber mengirim terbalik', () => {
    const hasil = gabungTahun([{ id: C, nama: '2024/2025' }, { id: A, nama: '2026/2027' }, { id: B, nama: '2025/2026' }]);
    assert.deepEqual(hasil.map((t) => t.id), [A, B, C]);
  });
});

describe('labelTahun', () => {
  it('menandai tahun aktif dengan (Aktif)', () => {
    assert.equal(labelTahun({ id: A, nama: '2026/2027', aktif: true }), '2026/2027 (Aktif)');
    assert.equal(labelTahun({ id: B, nama: '2025/2026', aktif: false }), '2025/2026');
  });
});

describe('rencanaTahun: sumber mana yang diminta untuk tahun terpilih', () => {
  const daftar = [A, B];
  it('tahun yang sama dengan bawaan sumber memakai jawaban bawaan (tanpa permintaan baru)', () => {
    assert.deepEqual(rencanaTahun({ dipilih: A, daftar }, A), { cara: 'bawaan' });
  });
  it('tahun lain yang ada di daftar sumber diminta dengan parameter', () => {
    assert.deepEqual(rencanaTahun({ dipilih: A, daftar }, B), { cara: 'param', id: B });
  });
  it('tahun yang tidak ada di daftar sumber: kosong, tanpa permintaan (menghindari 404)', () => {
    assert.deepEqual(rencanaTahun({ dipilih: A, daftar }, C), { cara: 'kosong' });
  });
  it('sumber belum menjawab atau tanpa tahun: kosong', () => {
    assert.deepEqual(rencanaTahun(null, A), { cara: 'kosong' });
    assert.deepEqual(rencanaTahun({ dipilih: null, daftar: [] }, A), { cara: 'kosong' });
  });
  it('tanpa tahun terpilih: bawaan sumber', () => {
    assert.deepEqual(rencanaTahun({ dipilih: A, daftar }, null), { cara: 'bawaan' });
  });
});
