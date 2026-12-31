import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  alamatBuat, asalIsi, asalLembar, bacaTab, gabungMid, kartuSesi, muatSemua, opsiSaringKelas, saringSesi, saringTugas, subJudul,
  tanggalPendek, urutSesi, urutTugas,
} from './aturanDaftar.js';

const sesi = (penilaian_id, dinilai, total, lain = {}) => ({
  penilaian_id, offering_id: 'o1', judul: `Sesi ${penilaian_id}`, jenis: 'PRAKTIK', tanggal: '2027-01-10',
  metrics: { total_siswa: total, sudah_dinilai: dinilai }, ...lain,
});

describe('tab di alamat', () => {
  it('bawaan praktik dan tes; alamat lama "langsung" tetap dikenal', () => {
    assert.equal(bacaTab(new URLSearchParams()), 'harian');
    assert.equal(bacaTab(new URLSearchParams('tab=mid')), 'mid');
    assert.equal(bacaTab(new URLSearchParams('tab=tugas')), 'tugas');
    assert.equal(bacaTab(new URLSearchParams('tab=langsung&jenis=PAS')), 'mid');
    assert.equal(bacaTab(new URLSearchParams('tab=langsung&jenis=PRAKTIK')), 'harian');
    assert.equal(bacaTab(new URLSearchParams('tab=apa')), 'harian');
  });

  it('kembali dari lembar nilai ke tab asalnya', () => {
    assert.match(asalIsi({ tugas: 't1' }), /\?tab=tugas$/);
    assert.match(asalIsi({ jenis: 'PTS' }), /\?tab=mid$/);
    assert.doesNotMatch(asalIsi({ jenis: 'PRAKTIK' }), /tab=/);
    assert.doesNotMatch(asalIsi({}), /tab=/);
  });

  it('tombol kembali lembar nilai mengikuti halaman asal di riwayat', () => {
    const jendela = (idx, ...alamat) => ({
      history: { state: { idx } },
      navigation: alamat.length ? { currentEntry: { index: alamat.length }, entries: () => alamat.map((a) => ({ url: `http://web.tiruan${a}` })) } : undefined,
    });
    assert.equal(asalLembar(jendela(2, '/dashboard/guru-sekolah', '/dashboard/guru-sekolah/nilai?offering=o1')), 'Nilai');
    assert.equal(asalLembar(jendela(1, '/dashboard/guru-sekolah/penilaian?tab=mid')), 'Penilaian');
    assert.equal(asalLembar(jendela(1, '/dashboard/guru-sekolah/tugas/t1')), 'Tugas');
    assert.equal(asalLembar(jendela(1, '/dashboard/guru-sekolah')), 'Kembali');
    assert.equal(asalLembar(jendela(1)), 'Kembali');
    // Dibuka langsung atau sesudah tab baru: tidak ada riwayat aplikasi.
    assert.equal(asalLembar(jendela(0, '/login')), null);
    assert.equal(asalLembar(undefined), null);
  });

  it('alamat halaman buat membawa jenis dan kelas bila ada', () => {
    assert.match(alamatBuat(), /\/penilaian\/buat$/);
    assert.match(alamatBuat({ jenis: 'PAS', offeringId: 'o 1' }), /\/buat\?jenis=PAS&kelas=o\+1$/);
  });
});

describe('kartu praktik dan tes', () => {
  const daftar = [
    sesi('a', 30, 30, { tanggal: '2027-01-20' }),
    sesi('b', 0, 30, { tanggal: '2027-01-05' }),
    sesi('c', 10, 30, { tanggal: '2027-01-15', jenis: 'TES_LISAN', offering_id: 'o2', judul: 'Identitas' }),
  ];

  it('yang belum selesai di depan, lalu tanggal terbaru', () => {
    assert.deepEqual(urutSesi(daftar).map((s) => s.penilaian_id), ['c', 'b', 'a']);
  });

  it('saringan judul, kelas, dan jenis', () => {
    assert.deepEqual(saringSesi(daftar, { cari: ' ident ' }).map((s) => s.penilaian_id), ['c']);
    assert.deepEqual(saringSesi(daftar, { offeringId: 'o1' }).map((s) => s.penilaian_id), ['a', 'b']);
    assert.deepEqual(saringSesi(daftar, { jenis: 'TES_LISAN' }).map((s) => s.penilaian_id), ['c']);
    assert.equal(saringSesi(daftar, {}).length, 3);
  });

  it('status dan sisa yang belum dinilai', () => {
    assert.deepEqual(kartuSesi(sesi('a', 0, 32)), { dinilai: 0, total: 32, perlu: 32, status: 'Belum dinilai' });
    assert.deepEqual(kartuSesi(sesi('a', 21, 34)), { dinilai: 21, total: 34, perlu: 13, status: 'Sebagian' });
    assert.deepEqual(kartuSesi(sesi('a', 34, 34)), { dinilai: 34, total: 34, perlu: 0, status: 'Selesai' });
    assert.equal(kartuSesi(sesi('a', 0, 0)).status, 'Selesai');
  });
});

describe('Mid dan Ujian Semester per kelas', () => {
  const baris = (offering_id, nama_kelas, penilaian_id) => ({
    offering_id, penilaian_id, kelas: { nama_kelas }, mata_pelajaran: { nama_mapel: 'Matematika' },
    metrics: { total_siswa: 30, sudah_dinilai: 0 },
  });

  it('dua baris satu kelas; urutan mengikuti daftar server', () => {
    const hasil = gabungMid([baris('o1', 'X 1', 'p1'), baris('o2', 'X 2', null)], [baris('o1', 'X 1', null), baris('o2', 'X 2', 'u2')]);
    assert.deepEqual(hasil.map((k) => [k.offering_id, k.kelas, k.mapel, k.total, k.PTS?.penilaian_id, k.PAS?.penilaian_id]), [
      ['o1', 'X 1', 'Matematika', 30, 'p1', null],
      ['o2', 'X 2', 'Matematika', 30, null, 'u2'],
    ]);
  });

  it('pilihan kelas memakai offering', () => {
    const opsi = opsiSaringKelas(gabungMid([baris('o1', 'X 1', null)], []), 'o1');
    assert.deepEqual(opsi, [
      { nilai: '', teks: 'Semua kelas', dipilih: false },
      { nilai: 'o1', teks: 'X 1 · Matematika', dipilih: true },
    ]);
  });
});

describe('dari tugas', () => {
  const tugas = (id, grading_status, due_at, judul = id) => ({ id, judul, grading_status, due_at, jadwal: { kelas: 'X 1' } });
  const daftar = [
    tugas('a', 'SELESAI', '2027-01-22T00:00:00Z'),
    tugas('b', 'PERLU_DINILAI', '2027-01-10T00:00:00Z'),
    tugas('c', 'PERLU_DINILAI', '2027-01-18T00:00:00Z', 'Kuis aljabar'),
  ];

  it('yang perlu dinilai di depan, lalu batas terbaru', () => {
    assert.deepEqual(urutTugas(daftar).map((t) => t.id), ['c', 'b', 'a']);
  });

  it('saringan judul dan belum selesai', () => {
    assert.deepEqual(saringTugas(daftar, { cari: 'ALJABAR' }).map((t) => t.id), ['c']);
    assert.deepEqual(saringTugas(daftar, { hanyaBelum: true }).map((t) => t.id), ['b', 'c']);
  });
});

describe('teks', () => {
  it('tanggal pendek dan subjudul semester', () => {
    assert.equal(tanggalPendek('2027-01-22', 'Asia/Jakarta'), '22 Januari');
    assert.equal(tanggalPendek(null, 'Asia/Jakarta'), '');
    assert.equal(
      subJudul({ semester: 'GENAP', tahun_ajaran: '2026/2027' }),
      'Praktik, tes, mid dan ujian semester, serta tugas pada semester Genap 2026/2027',
    );
    assert.equal(subJudul(null), 'Praktik, tes, mid dan ujian semester, serta tugas');
  });
});

describe('muatSemua', () => {
  it('halaman diambil berurutan sampai total, baris ganda dibuang', async () => {
    const diminta = [];
    const hasil = await muatSemua(async (page, limit) => {
      diminta.push([page, limit]);
      return { data: page === 1 ? [{ id: 1 }, { id: 2 }] : [{ id: 2 }, { id: 3 }], meta: { total: 4 } };
    }, 2, (b) => b.id);
    assert.deepEqual(diminta, [[1, 2], [2, 2]]);
    assert.deepEqual(hasil, { data: [{ id: 1 }, { id: 2 }, { id: 3 }], total: 4 });
  });

  it('tanpa meta: satu permintaan', async () => {
    let n = 0;
    const hasil = await muatSemua(async () => { n += 1; return { data: [{ id: 1 }] }; }, 50, (b) => b.id);
    assert.equal(n, 1);
    assert.equal(hasil.total, 1);
  });

  it('dibatasi dua puluh halaman', async () => {
    let n = 0;
    await muatSemua(async (page) => { n += 1; return { data: [{ id: page }], meta: { total: 100000 } }; }, 1, (b) => b.id);
    assert.equal(n, 20);
  });
});
