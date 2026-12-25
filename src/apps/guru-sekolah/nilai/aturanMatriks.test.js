import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  badanKolom, gabungRoster, jenisSel, kolomDari, muridKolom, namaBerkasPdf, ringkasMurid, sudahLewat,
} from './aturanMatriks.js';

describe('aturan tabel Nilai', () => {
  it('kolom bernomor menurut urutan server; maks kosong 100', () => {
    const [a, b] = kolomDari({ sesi_list: [{ id: 'x', urutan: 1, judul: 'Bab 1', tanggal: '2026-12-01' }, { id: 'y', urutan: 2, maks: 20, kkm: 15 }] }, 'PRAKTIK');
    assert.deepEqual([a.nama, a.judul, a.maks, a.kkm], ['Praktik 1', 'Bab 1', 100, null]);
    assert.deepEqual([b.nama, b.maks, b.kkm], ['Praktik 2', 20, 15]);
    assert.equal(kolomDari({ sesi_list: [{ id: 'p', urutan: 1 }] }, 'PTS')[0].nama, 'Mid Semester');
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

  it('nama PDF tanpa spasi', () => {
    assert.equal(namaBerkasPdf({ mata_pelajaran: 'Matematika', kelas: 'VIII A' }), 'Nilai_Matematika_VIII_A.pdf');
  });
});

const meta = (tulis, sesi, lain = {}) => ({ write_target: tulis, sesi_list: sesi, ...lain });
const jawaban = (m, data) => ({ meta: m, data });
const sel = (teks, terkunci = false) => ({ teks, terkunci });
const KONTEKS = { hariIni: '2026-12-25', zona: 'Asia/Jakarta', semesterTerkunci: false };

describe('proyek dan susulan', () => {
  it('susulan dinamai menurut kategori_tugas; bernomor hanya bila lebih dari satu', () => {
    const sesi = [
      { id: 'a', urutan: 1, kategori_tugas: 'PTS' }, { id: 'b', urutan: 2, kategori_tugas: 'PAS' },
      { id: 'c', urutan: 3, kategori_tugas: 'PAS' },
    ];
    assert.deepEqual(kolomDari(meta('tugas_mapel', sesi), 'TUGAS_SUSULAN').map((k) => k.nama), [
      'Susulan Mid Semester', 'Susulan Ujian Semester 1', 'Susulan Ujian Semester 2',
    ]);
    assert.equal(kolomDari(meta('tugas_mapel', [{ id: 'p', urutan: 1 }]), 'TUGAS_PROYEK')[0].nama, 'Proyek 1');
  });

  it('bukan sasaran susulan tidak tampil dan tidak dihitung kosong; tugas lain ditandai', () => {
    const [susulan] = kolomDari(meta('tugas_mapel', [{ id: 's', urutan: 1, kategori_tugas: 'PTS' }]), 'TUGAS_SUSULAN');
    const [harian] = kolomDari(meta('tugas_mapel', [{ id: 'h', urutan: 1 }]), 'TUGAS_HARIAN');
    assert.equal(jenisSel(susulan, sel('', true), false), null);
    assert.equal(jenisSel(harian, sel('', true), false), 'bukan');
    assert.equal(jenisSel(harian, sel('', true), true), 'baca');
    assert.equal(jenisSel(susulan, sel('', true), true), null);
    assert.equal(jenisSel(susulan, sel('80', true), true), 'baca');
  });

  it('rata-rata susulan terpisah dari Mid; tanpa sel susulan tidak ada kotaknya', () => {
    const kolom = [
      { id: 'm', kategori: 'PTS', tugas: false, maks: 100, kkm: 75, tanggal: '2026-12-01' },
      { id: 's', kategori: 'TUGAS_SUSULAN', kategoriTugas: 'PTS', tugas: true, maks: 20, kkm: 15, tanggal: '2026-12-10' },
    ];
    const isi = { m: sel('60'), s: sel('18') };
    const hasil = ringkasMurid(kolom, (id) => isi[id], KONTEKS);
    assert.deepEqual(hasil.rata.map((r) => [r.label, r.rata]).filter(([, n]) => n !== null), [['Mid Semester', 60], ['Susulan Mid Semester', 90]]);
    assert.equal(hasil.bawah, 1, 'per penilaian: 60 di bawah 75, 18 tidak di bawah 15');
    const bukan = ringkasMurid(kolom, (id) => (id === 's' ? sel('', true) : isi[id]), KONTEKS);
    assert.deepEqual(bukan.rata.map((r) => r.label), ['Tugas harian', 'Praktik', 'Tes lisan', 'Tes tertulis', 'Mid Semester', 'Ujian Semester']);
    assert.equal(bukan.kosong, 0);
  });
});

describe('ringkasan murid', () => {
  it('kosong dihitung hanya sesudah lewat: tugas sesudah hari batas, sesi sejak harinya', () => {
    const tugas = { tugas: true, tanggal: '2026-12-24T17:30:00Z' }; // 25 Des di Jakarta
    assert.equal(sudahLewat(tugas, '2026-12-25', 'Asia/Jakarta'), false);
    assert.equal(sudahLewat(tugas, '2026-12-26', 'Asia/Jakarta'), true);
    assert.equal(sudahLewat({ tugas: false, tanggal: '2026-12-25' }, '2026-12-25', 'Asia/Jakarta'), true);
    assert.equal(sudahLewat({ tugas: false, tanggal: '2026-12-26' }, '2026-12-25', 'Asia/Jakarta'), false);
  });

  it('0 dihitung, kosong tidak; rata-rata ke bawah dua desimal', () => {
    const kolom = ['a', 'b', 'c'].map((id) => ({ id, kategori: 'PRAKTIK', tugas: false, maks: 100, kkm: null, tanggal: null }));
    const isi = { a: sel('0'), b: sel('1'), c: sel('') };
    const hasil = ringkasMurid(kolom, (id) => isi[id], KONTEKS);
    assert.equal(hasil.rata.find((r) => r.label === 'Praktik').rata, 0.5);
    assert.equal(hasil.kosong, 1);
    assert.equal(hasil.bawah, 0);
  });
});

describe('semester terkunci', () => {
  it('sel tugas kosong tidak dihitung kosong: sasaran tidak dapat dibedakan; sel sesi tetap dihitung', () => {
    const kolom = [
      { id: 't', kategori: 'TUGAS_HARIAN', tugas: true, tanggal: '2026-09-01', maks: 100 },
      { id: 'p', kategori: 'PRAKTIK', tugas: false, tanggal: '2026-09-01', maks: 100 },
    ];
    const konteks = { hariIni: '2026-12-25', zona: 'Asia/Jakarta', semesterTerkunci: true };
    assert.equal(ringkasMurid(kolom, () => ({ teks: '', terkunci: true }), konteks).kosong, 1);
  });
});

describe('gabungan kategori', () => {
  const murid = (id, nama, kolom) => ({ siswa_id: id, nama, nilai_per_sesi: { [kolom]: 1 }, bisa_diisi: { [kolom]: true } });

  it('satu baris per murid; penulis mengikuti kategori; urutan server dipertahankan', () => {
    const hasil = gabungRoster([
      { kategori: 'TUGAS_HARIAN', versi: 5, jawaban: jawaban(meta('tugas_mapel', [{ id: 't', urutan: 1 }]), [murid('2', 'budi', 't'), murid('1', 'Citra', 't'), murid('3', 'Zaki', 't')]) },
      { kategori: 'PRAKTIK', versi: 7, jawaban: jawaban(meta('penilaian_langsung', [{ id: 'p', urutan: 1 }], { semester_terkunci: true }), [murid('1', 'Citra', 'p'), murid('4', 'Dewi', 'p')]) },
    ]);
    assert.deepEqual(hasil.baris.map((m) => m.nama), ['budi', 'Citra', 'Dewi', 'Zaki']);
    assert.deepEqual(hasil.baris[1].nilai_per_sesi, { t: 1, p: 1 });
    assert.deepEqual(hasil.kolom.map((k) => [k.id, k.writeTarget, k.tugas, k.versi]), [['t', 'tugas_mapel', true, 5], ['p', 'penilaian_langsung', false, 7]]);
    assert.equal(hasil.terkunci, true);
  });
});

// Jawaban contoh dari kontrak akhir server (NW-12), nama bidangnya apa adanya.
const CONTOH_SUSULAN = {
  meta: {
    offering_id: '0a1b', mata_pelajaran: 'Sejarah', kelas: 'X-A', kategori: 'TUGAS_SUSULAN', semester_ajaran_id: '7c2d',
    write_target: 'tugas_mapel', total_siswa: 2,
    sesi_list: [
      { id: 't-1', urutan: 1, tanggal: '2026-10-05T07:00:00.000Z', judul: 'Susulan Mid Sejarah', maks: 100, kkm: 75, kategori_tugas: 'PTS' },
      { id: 't-2', urutan: 2, tanggal: '2026-12-08T07:00:00.000Z', judul: 'Susulan Ujian Sejarah', maks: 100, kkm: 75, kategori_tugas: 'PAS' },
    ],
    need_create: false,
  },
  data: [
    { siswa_id: 's-1', nama: 'Andi', nilai_per_sesi: { 't-1': 80, 't-2': null }, bisa_diisi: { 't-1': true, 't-2': false } },
    { siswa_id: 's-2', nama: 'Bunga', nilai_per_sesi: { 't-1': null, 't-2': null }, bisa_diisi: { 't-1': false, 't-2': true } },
  ],
};

describe('kontrak server proyek dan susulan', () => {
  it('jawaban contoh: kolom per jenis, dan tiap murid hanya melihat susulan sasarannya', () => {
    const { kolom, baris } = gabungRoster([{ kategori: 'TUGAS_SUSULAN', versi: 1, jawaban: CONTOH_SUSULAN }]);
    assert.deepEqual(kolom.map((k) => [k.id, k.nama, k.tugas, k.writeTarget]), [
      ['t-1', 'Susulan Mid Semester', true, 'tugas_mapel'], ['t-2', 'Susulan Ujian Semester', true, 'tugas_mapel'],
    ]);
    const tampil = baris.map((m) => kolom.filter((k) => {
      const terkunci = m.bisa_diisi[k.id] !== true;
      return jenisSel(k, { teks: String(m.nilai_per_sesi[k.id] ?? ''), terkunci }, false) !== null;
    }).map((k) => k.id));
    assert.deepEqual(tampil, [['t-1'], ['t-2']]);
  });

  it('need_create pada kategori baru: tidak ada kolom, jadi tidak ada kartu maupun tombol membuat sesi', () => {
    const kosong = { meta: { ...CONTOH_SUSULAN.meta, kategori: 'TUGAS_PROYEK', sesi_list: [], need_create: true }, data: [] };
    assert.deepEqual(gabungRoster([{ kategori: 'TUGAS_PROYEK', versi: 1, jawaban: kosong }]).kolom, []);
  });
});
