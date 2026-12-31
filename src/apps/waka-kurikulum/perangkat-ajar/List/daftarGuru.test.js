import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  grupKartu, saringanDariStatus, saringGuru, SARINGAN, siapkanGuru,
} from './daftarGuru.js';

const jenis = (total, disetujui = 0, menunggu = 0, revisi = 0, terlambat = 0) => ({
  total, disetujui, menunggu_validasi: menunggu, perlu_revisi: revisi,
  belum_unggah: total - disetujui - menunggu - revisi, terlambat,
});
const guru = (id, nama, ringkasan, persen, mapel = ['Informatika (X TKJ 1)']) => siapkanGuru({
  guru_id: id, nama, nip: `1990${id}`, mapel, ringkasan_jenis: ringkasan, kelengkapan_persen: persen,
});
const SEMUA = [
  guru(1, 'Sari', { silabus: jenis(2, 2), cp: jenis(2, 2) }, 100),
  guru(2, 'Bayu', { silabus: jenis(2, 0, 2), cp: jenis(2, 0, 0, 1, 1) }, 75),
  guru(3, 'Yoga', { silabus: jenis(2), cp: jenis(2) }, 0, ['Basis Data (XI RPL)', 'Basis Data (XI RPL 2)']),
];
const nama = (daftar) => daftar.map((g) => g.nama);

describe('daftar guru', () => {
  it('menjumlahkan seluruh jenis dan membuang kelas dari nama mapel', () => {
    assert.deepEqual(SEMUA[1].r, {
      total: 4, disetujui: 0, menunggu_validasi: 2, perlu_revisi: 1, belum_unggah: 1, terlambat: 1, ada: 3,
    });
    assert.deepEqual(SEMUA[2].mapel, ['Basis Data']);
    assert.equal(SEMUA[2].penugasan.length, 2);
  });

  it('saringan rancangan dan saringan halaman lama', () => {
    const hasil = Object.fromEntries(SARINGAN.map((s) => [s.nilai, nama(saringGuru(SEMUA, { saringan: s.nilai, urutan: 'nama' }))]));
    assert.deepEqual(hasil, {
      semua: ['Bayu', 'Sari', 'Yoga'],
      menunggu: ['Bayu'],
      revisi: ['Bayu'],
      belum: ['Bayu', 'Yoga'],
      lengkap: ['Sari'],
      terlambat: ['Bayu'],
      disetujui: ['Sari'],
      'belum-terverifikasi': ['Bayu', 'Yoga'],
    });
  });

  it('urutan: bawaan kelengkapan terendah; menunggu terbanyak; nama; tertinggi', () => {
    assert.deepEqual(nama(saringGuru(SEMUA)), ['Yoga', 'Bayu', 'Sari']);
    assert.deepEqual(nama(saringGuru(SEMUA, { urutan: 'validasi' })), ['Bayu', 'Yoga', 'Sari']);
    assert.deepEqual(nama(saringGuru(SEMUA, { urutan: 'nama' })), ['Bayu', 'Sari', 'Yoga']);
    assert.deepEqual(nama(saringGuru(SEMUA, { urutan: 'tinggi' })), ['Sari', 'Bayu', 'Yoga']);
  });

  it('cari nama, NIP, atau mapel', () => {
    assert.deepEqual(nama(saringGuru(SEMUA, { q: ' yog ' })), ['Yoga']);
    assert.deepEqual(nama(saringGuru(SEMUA, { q: '19902' })), ['Bayu']);
    assert.deepEqual(nama(saringGuru(SEMUA, { q: 'basis' })), ['Yoga']);
  });

  it('saringan jenis: masih ada dokumen jenis itu yang belum disetujui', () => {
    assert.deepEqual(nama(saringGuru(SEMUA, { jenis: 'cp', urutan: 'nama' })), ['Bayu', 'Yoga']);
    assert.deepEqual(saringGuru(SEMUA, { jenis: 'tidak-ada' }), []);
  });

  it('?status= dipetakan ke saringan; nilai asing diabaikan', () => {
    assert.equal(saringanDariStatus('menunggu_validasi'), 'menunggu');
    assert.equal(saringanDariStatus('terlambat'), 'terlambat');
    assert.equal(saringanDariStatus('constructor'), 'semua');
    assert.equal(saringanDariStatus(null), 'semua');
  });

  it('kelompok di kartu hanya yang berisi, dengan jenis penyumbangnya', () => {
    assert.deepEqual(
      grupKartu(SEMUA[1]).map((g) => [g.huruf, g.jumlah, g.jenis.map((j) => [j.kode, j.jumlah])]),
      [['M', 2, [['silabus', 2]]], ['R', 1, [['cp', 1]]], ['B', 1, [['cp', 1]]]],
    );
    assert.deepEqual(grupKartu(SEMUA[0]), []);
  });
});
