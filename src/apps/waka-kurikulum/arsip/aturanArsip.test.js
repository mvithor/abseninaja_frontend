// Aturan murni halaman Arsip Perangkat Ajar Waka.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  folderGuru, folderJenis, hitungan, isiZip, opsiLingkup, paramLingkup, peristiwaRiwayat, statusZip, tanggalDokumen,
  zipTerlaluBesar,
} from './aturanArsip.js';

const smt = (id, nama, ta, aktif = false) => ({ id, label: `${nama} ${ta}`, tahun_ajaran: { id: `ta-${ta}`, nama: ta }, is_aktif: aktif });
const dok = (id, lebih = {}) => ({
  dokumen_id: id, jenis: { kode: 'modul_ajar', label: 'Modul Ajar' }, guru: { id: 1, nama: 'Sari' }, status: 'disetujui',
  file: { nama: `${id}.pdf`, ukuran: 1024 }, ...lebih,
});

describe('lingkup semester', () => {
  const semester = [smt('a', 'Ganjil', '2026/2027', true), smt('b', 'Genap', '2025/2026'), smt('c', 'Ganjil', '2025/2026')];

  it('semua semester, lalu "Semua semester" hanya untuk tahun ajaran berisi lebih dari satu', () => {
    assert.deepEqual(opsiLingkup(semester).map((o) => [o.nilai, o.teks]), [
      ['s:a', 'Ganjil 2026/2027 (Aktif)'], ['s:b', 'Genap 2025/2026'], ['s:c', 'Ganjil 2025/2026'],
      ['t:ta-2025/2026', 'Semua semester 2025/2026'],
    ]);
  });

  it('diterjemahkan ke parameter rute arsip', () => {
    assert.deepEqual(paramLingkup('s:a'), { semester_ajaran_id: 'a' });
    assert.deepEqual(paramLingkup('t:x'), { tahun_ajaran_id: 'x' });
    assert.equal(paramLingkup(''), null);
  });
});

describe('isi ZIP', () => {
  const semua = [dok('1'), dok('2', { status: 'menunggu_validasi' }), dok('3', { status: 'perlu_revisi' })];

  it('tanpa saringan status hanya yang disetujui; saringan status dipakai bila dipilih', () => {
    assert.equal(statusZip(''), 'disetujui');
    assert.deepEqual(isiZip(semua, '').map((d) => d.dokumen_id), ['1']);
    assert.deepEqual(isiZip(semua, 'perlu_revisi').map((d) => d.dokumen_id), ['3']);
  });

  it('batas 500 MB dihitung dari ukuran berkas', () => {
    assert.equal(zipTerlaluBesar([dok('1', { file: { ukuran: 500 * 1024 * 1024 } })]), false);
    assert.equal(zipTerlaluBesar([dok('1', { file: { ukuran: 500 * 1024 * 1024 } }), dok('2')]), true);
    assert.equal(hitungan([dok('1'), dok('2', { file: null })]), '2 dokumen · 1 KB');
  });
});

describe('folder', () => {
  const jenis = [{ kode: 'cp', label: 'Capaian Pembelajaran' }, { kode: 'modul_ajar', label: 'Modul Ajar' }];

  it('per jenis: urutan daftar jenis, folder kosong tetap ada, jenis nonaktif yang berberkas tidak hilang', () => {
    const d = [dok('1'), dok('2', { jenis: { kode: 'prota', label: 'Prota' } })];
    assert.deepEqual(folderJenis(d, jenis).map((f) => [f.judul, f.dokumen.length]), [
      ['Capaian Pembelajaran', 0], ['Modul Ajar', 1], ['Prota', 1],
    ]);
    assert.deepEqual(folderJenis(d, jenis, true).map((f) => f.judul), ['Modul Ajar', 'Prota']);
  });

  it('per guru: satu folder per guru, urut nama', () => {
    const d = [dok('1'), dok('2', { guru: { id: 2, nama: 'Andi' } }), dok('3')];
    assert.deepEqual(folderGuru(d).map((f) => [f.judul, f.dokumen.length, f.guru]), [['Andi', 1, true], ['Sari', 2, true]]);
  });
});

describe('tanggal dan riwayat', () => {
  it('tanggal disetujui hanya untuk dokumen yang disetujui', () => {
    const d = { status: 'disetujui', divalidasi_pada: '2026-03-02T01:00:00Z', diunggah_pada: '2026-03-01T01:00:00Z' };
    assert.equal(tanggalDokumen(d, 'Asia/Jakarta').arti, 'Disetujui');
    assert.equal(tanggalDokumen({ ...d, status: 'perlu_revisi' }, 'Asia/Jakarta').arti, 'Diunggah');
  });

  it('terbaru dulu: versi tanpa keputusan menunggu validasi, versi lama membawa catatan revisi', () => {
    const hasil = peristiwaRiwayat([
      { versi: 1, diunggah_pada: '2026-03-01T01:00:00Z', nama_file: 'a.pdf', ukuran: 2048, terlambat: true,
        keputusan: { status: 'perlu_revisi', catatan: 'Lengkapi', oleh: 'Anwar', pada: '2026-03-02T01:00:00Z' } },
      { versi: 2, diunggah_pada: '2026-03-03T01:00:00Z', nama_file: 'b.pdf', ukuran: 4096, keputusan: null },
    ], 'Sari', 'Asia/Jakarta');
    assert.deepEqual(hasil.map((p) => [p.rupa, p.versi, p.judul]), [
      ['M', 2, 'Menunggu validasi'], ['U', 2, 'Diunggah'], ['R', 1, 'Diminta revisi'], ['U', 1, 'Diunggah'],
    ]);
    assert.equal(hasil[2].catatan, 'Lengkapi');
    assert.match(hasil[2].keterangan, /^Anwar · /);
    assert.deepEqual(hasil[3].berkas, { nama: 'a.pdf', ukuran: '2 KB' });
    assert.equal(hasil[3].terlambat, true);
  });
});
