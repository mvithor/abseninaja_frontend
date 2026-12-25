// Penggabungan kartu tugas dan kelompoknya. Semua data karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  barisUtama, gabungTugas, grupDari, hariTanggal, kelompokDari, muatSemuaTugas, teksSisa, urutkanTugas,
} from './kelompokTugas.js';

const ZONA = 'Asia/Jakarta';
const HARI_INI = '2026-12-25';
const baris = (id, kelas, lain = {}) => ({
  id, offering_id: `o-${kelas}`, judul: 'Latihan', status: 'PUBLISHED', kategori_tugas: 'HARIAN', max_score: 100,
  submission_mode: 'FILE', due_at: '2026-12-30T16:59:59.000Z', target_mode: 'FULL_CLASS', target_count: 0,
  jadwal: { kelas, mata_pelajaran: 'Matematika', mata_pelajaran_id: 1 },
  metrics: { submissions_submitted: 0, submissions_graded: 0 }, ...lain,
});

describe('gabung baris per kelas', () => {
  it('menggabung hanya baris yang mapel, judul, kategori, tenggat, maksimal, cara, sasaran, dan status sama', () => {
    const grup = gabungTugas([
      baris('a', 'X 2'), baris('b', 'X 10'), baris('c', 'X 3', { judul: 'Lain' }), baris('d', 'X 4', { max_score: 50 }),
      baris('e', 'X 5', { status: 'DRAFT' }), baris('f', 'X 6', { due_at: null }), baris('g', 'X 7', { submission_mode: 'TEXT' }),
      baris('h', 'X 8', { kategori_tugas: 'PROYEK' }), baris('i', 'X 9', { jadwal: { kelas: 'X 9', mata_pelajaran_id: 2 } }),
    ]);
    assert.equal(grup.length, 8);
    assert.deepEqual(grupDari(grup, 'b').baris.map((t) => t.id), ['a', 'b'], 'kelas diurutkan secara angka');
  });

  it('sasaran murid tertentu tidak digabung, dan dua baris untuk kelas yang sama adalah dua tugas', () => {
    assert.equal(gabungTugas([baris('a', 'X 1', { target_mode: 'SELECTED' }), baris('b', 'X 2', { target_mode: 'SELECTED' })]).length, 2);
    const grup = gabungTugas([baris('a', 'X 1'), baris('b', 'X 1'), baris('c', 'X 2')]);
    assert.deepEqual(grup.map((g) => g.baris.map((t) => t.id)), [['a', 'c'], ['b']]);
  });

  it('perlu dinilai dihitung per kelas dan tidak minus; kelas yang menunggu dibuka lebih dulu', () => {
    const [g] = gabungTugas([
      baris('a', 'X 1', { metrics: { submissions_submitted: 2, submissions_graded: 5 } }),
      baris('b', 'X 2', { metrics: { submissions_submitted: 7, submissions_graded: 4 } }),
    ]);
    assert.equal(g.perlu, 3);
    assert.equal(barisUtama(g).id, 'b');
  });
});

describe('kelompok dan urutan', () => {
  const grupKan = (lain) => gabungTugas([baris('a', 'X 1', lain)])[0];
  const kelompok = (lain) => kelompokDari(grupKan(lain), HARI_INI, ZONA);

  it('perlu dinilai, berjalan sampai hari tenggat, selesai, lalu draf dan arsip', () => {
    assert.equal(kelompok({ metrics: { submissions_submitted: 1, submissions_graded: 0 }, due_at: '2026-12-01T00:00:00Z' }), 'perlu');
    assert.equal(kelompok({ due_at: '2026-12-25T16:59:59.000Z' }), 'jalan');
    assert.equal(kelompok({ due_at: null }), 'jalan');
    assert.equal(kelompok({ due_at: '2026-12-24T16:59:59.000Z' }), 'selesai');
    assert.equal(kelompok({ status: 'ARCHIVED', metrics: { submissions_submitted: 1, submissions_graded: 0 } }), 'draf');
  });

  it('terbit dulu, lalu yang menunggu dinilai, lalu tenggat terdekat', () => {
    const grup = gabungTugas([
      baris('arsip', 'X 1', { status: 'ARCHIVED' }),
      baris('jauh', 'X 1', { judul: 'B', due_at: '2027-01-10T00:00:00Z' }),
      baris('dekat', 'X 1', { judul: 'C' }),
      baris('tunggu', 'X 1', { judul: 'D', due_at: '2027-02-01T00:00:00Z', metrics: { submissions_submitted: 1, submissions_graded: 0 } }),
    ]);
    assert.deepEqual(urutkanTugas(grup).map((g) => g.id), ['tunggu', 'dekat', 'jauh', 'arsip']);
  });

  it('sisa waktu dan tanggal menurut zona sekolah', () => {
    assert.deepEqual([4, 1, 0, -2, null].map(teksSisa), ['4 hari lagi', 'Besok', 'Hari ini', 'Lewat 2 hari', '']);
    assert.equal(hariTanggal('2026-12-25T16:59:59.000Z', 'Asia/Jayapura'), 'Sabtu, 26 Desember');
    assert.equal(hariTanggal(null, ZONA), '');
  });
});

describe('memuat semua halaman', () => {
  it('50 per halaman, berurutan, berhenti sesuai total', async () => {
    const diminta = [];
    const api = {
      daftarTugas: async (p) => {
        diminta.push(p);
        const data = Array.from({ length: p.page < 3 ? 50 : 1 }, (_, i) => ({ id: `${p.page}-${i}` }));
        return { data, meta: { total: 101 } };
      },
    };
    assert.equal((await muatSemuaTugas(api)).length, 101);
    assert.deepEqual(diminta, [{ page: 1, limit: 50 }, { page: 2, limit: 50 }, { page: 3, limit: 50 }]);
  });

  it('daftar kosong: satu permintaan', async () => {
    let jumlah = 0;
    assert.deepEqual(await muatSemuaTugas({ daftarTugas: async () => { jumlah += 1; return { data: [], meta: { total: 0 } }; } }), []);
    assert.equal(jumlah, 1);
  });
});
