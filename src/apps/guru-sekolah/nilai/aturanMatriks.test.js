import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { badanKolom, bacaKategori, idDilewati, kolomDari, muridKolom, namaBerkasPdf } from './aturanMatriks.js';

describe('aturan tabel Nilai', () => {
  it('kolom bernomor menurut urutan server; maks kosong 100', () => {
    const [a, b] = kolomDari({ sesi_list: [{ id: 'x', urutan: 1, judul: 'Bab 1', tanggal: '2026-12-01' }, { id: 'y', urutan: 2, maks: 20, kkm: 15 }] }, 'PRAKTIK');
    assert.deepEqual([a.nama, a.judul, a.maks, a.kkm], ['Praktik 1', 'Bab 1', 100, null]);
    assert.deepEqual([b.nama, b.maks, b.kkm], ['Praktik 2', 20, 15]);
    assert.equal(kolomDari({ sesi_list: [{ id: 'p', urutan: 1 }] }, 'PTS')[0].nama, 'PTS');
  });

  it('sel tanpa bisa_diisi terkunci; 0 tetap 0', () => {
    const baris = [{ siswa_id: 's', nama: 'S', nilai_per_sesi: { x: 0 }, bisa_diisi: { x: true } }];
    assert.deepEqual(muridKolom(baris, 'x'), [{ id: 's', nama: 'S', angka: 0, catatan: null, terkunci: false }]);
    assert.equal(muridKolom(baris, 'y')[0].terkunci, true);
  });

  it('nama id kolom mengikuti write_target', () => {
    const kiriman = { entries: [], sebelumnya: [] };
    assert.equal(badanKolom('tugas_mapel', 'k', kiriman).tugas_id, 'k');
    assert.equal(badanKolom('penilaian_langsung', 'k', kiriman).penilaian_id, 'k');
    assert.equal('tugas_id' in badanKolom('penilaian_langsung', 'k', kiriman), false);
  });

  it('membaca murid terlewat dari `dilewati` maupun `results`', () => {
    assert.deepEqual(idDilewati({ kode: 'SEBAGIAN_NILAI_DILEWATI', dilewati: ['a'] }), ['a']);
    assert.deepEqual(idDilewati({ summary: { invalid: 1 }, results: [{ siswa_id: 'b', status: 'invalid' }] }), ['b']);
    assert.deepEqual(idDilewati({ message: 'ok' }), []);
  });

  it('kategori asing kembali ke Tugas Harian; nama PDF tanpa spasi', () => {
    assert.equal(bacaKategori('PROYEK'), 'TUGAS_HARIAN');
    assert.equal(namaBerkasPdf({ mata_pelajaran: 'Matematika', kelas: 'VIII A' }), 'Nilai_Matematika_VIII_A.pdf');
  });
});
