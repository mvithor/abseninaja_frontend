// Model satu daftar Arsip guru: rekap kelas, rekap ekskul, dan perangkat ajar disatukan lalu disaring dan dikelompokkan
// per semester. Aturan murni; tidak ada permintaan per baris.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  cacahBelumTersedia, hitungJenis, kelompokSemester, parameterUnduh, ringkasPaket, saringUnit, susunUnit, uraiJawabanArsip,
} from './arsipGuru.js';

const SEM_GANJIL = 'sem-ganjil';
const SEM_GENAP = 'sem-genap';
const rekap = (id, sm, mapel, kelas, tersedia = { jurnal: true, absensi: true, nilai: true }) => ({
  offering_id: id, semester_ajaran_id: sm === 'ganjil' ? SEM_GANJIL : SEM_GENAP, semester: sm, nama_mapel: mapel, nama_kelas: kelas, kode_offering: 'X', tersedia,
});
const ekskul = (id, sm, nama, tersedia = { jurnal: true, absensi: true }) => ({
  ekskul_id: id, semester_ajaran_id: sm === 'ganjil' ? SEM_GANJIL : SEM_GENAP, semester: sm, nama_ekskul: nama, tersedia,
});
const dok = (id, sm, mapel, kelas, jenis, lebih = {}) => ({
  dokumen_id: id,
  semester: { id: sm === 'ganjil' ? SEM_GANJIL : SEM_GENAP, label: `${sm === 'ganjil' ? 'Ganjil' : 'Genap'} 2026/2027` },
  mapel, kelas, jenis, status: 'disetujui', versi: 1, diunggah: '2026-12-11T11:40:47+07:00',
  pdf: { nama: `${id}.pdf`, ukuran: 1500 }, word: null, ...lebih,
});

const MASUKAN = () => ({
  rekap: [
    rekap('o1', 'ganjil', 'Matematika', 'X RPL 1', { jurnal: true, absensi: true, nilai: false }),
    rekap('o2', 'genap', 'Matematika', 'X RPL 1'),
  ],
  ekskul: [ekskul('e1', 'ganjil', 'Klub Sains'), ekskul('e2', 'ganjil', 'Robotika', { jurnal: false, absensi: false })],
  perangkat: [
    dok('d1', 'ganjil', 'Matematika', 'X RPL 1', 'Silabus'),
    dok('d2', 'ganjil', 'Matematika', 'X RPL 1', 'Modul Ajar', { word: { nama: 'm.docx', ukuran: 900 } }),
    dok('d3', 'genap', 'Informatika', 'XI AKL 1', 'KKTP'),
  ],
});

describe('susunUnit', () => {
  it('rekap menjadi satu unit per jenis dengan nama dan judul menurut rancangan', () => {
    const u = susunUnit(MASUKAN());
    const kelas = u.filter((x) => x.g === 'kelas' && x.smId === SEM_GANJIL);
    assert.deepEqual(kelas.map((x) => [x.judul, x.siapa, x.ok]), [
      ['Rekap Jurnal', 'Matematika X RPL 1', true],
      ['Rekap Absensi', 'Matematika X RPL 1', true],
      ['Rekap Nilai', 'Matematika X RPL 1', false],
    ]);
    assert.equal(kelas[2].alasan, 'Belum ada data nilai');
    assert.equal(kelas[0].alasan, undefined);
  });

  it('ekskul hanya Jurnal dan Absensi, siapa berawalan Ekskul, alasan menurut jenisnya', () => {
    const u = susunUnit(MASUKAN()).filter((x) => x.g === 'ekskul');
    assert.deepEqual(u.map((x) => [x.judul, x.siapa, x.ok, x.alasan]), [
      ['Rekap Jurnal', 'Ekskul Klub Sains', true, undefined],
      ['Rekap Absensi', 'Ekskul Klub Sains', true, undefined],
      ['Rekap Jurnal', 'Ekskul Robotika', false, 'Belum ada data jurnal'],
      ['Rekap Absensi', 'Ekskul Robotika', false, 'Belum ada data absensi'],
    ]);
  });

  it('perangkat ajar dikemas per semester, mapel, dan kelas; semua dokumen anggota paketnya', () => {
    const paket = susunUnit(MASUKAN()).filter((x) => x.g === 'pa');
    assert.equal(paket.length, 2);
    assert.equal(paket[0].siapa, 'Matematika X RPL 1');
    assert.deepEqual(paket[0].dokumen.map((d) => d.jenis), ['Silabus', 'Modul Ajar']);
    assert.equal(paket[0].jumlahWord, 1);
    assert.equal(paket[0].ok, true);
    assert.equal(paket[1].smId, SEM_GENAP);
  });

  it('kunci tiap unit unik dan stabil', () => {
    const k1 = susunUnit(MASUKAN()).map((x) => x.kunci);
    assert.equal(new Set(k1).size, k1.length);
    assert.deepEqual(susunUnit(MASUKAN()).map((x) => x.kunci), k1);
  });

  it('masukan kosong atau menyimpang: daftar kosong, tidak melempar', () => {
    assert.deepEqual(susunUnit({}), []);
    assert.deepEqual(susunUnit({ rekap: null, ekskul: 'x', perangkat: [null] }), []);
  });

  it('tersedia yang tidak lengkap dibaca sebagai belum ada data', () => {
    const u = susunUnit({ rekap: [{ ...rekap('o9', 'ganjil', 'Seni', 'X-1'), tersedia: null }] });
    assert.deepEqual(u.map((x) => x.ok), [false, false, false]);
  });
});

describe('hitungJenis dan cacahBelumTersedia', () => {
  it('hanya unit tersedia yang dihitung; paket perangkat dihitung satu', () => {
    const u = susunUnit(MASUKAN());
    assert.deepEqual(hitungJenis(u), { semua: 9, kelas: 5, ekskul: 2, pa: 2 });
  });
  it('belum tersedia dihitung dari daftar yang sedang tampil', () => {
    const u = susunUnit(MASUKAN());
    assert.equal(cacahBelumTersedia(u), 3);
    assert.equal(cacahBelumTersedia(saringUnit(u, { f: 'kelas', sm: 'semua', q: '' })), 1);
  });
});

describe('saringUnit', () => {
  const u = susunUnit(MASUKAN());
  it('semua tanpa saringan mengembalikan seluruhnya', () => {
    assert.equal(saringUnit(u, { f: 'semua', sm: 'semua', q: '' }).length, u.length);
  });
  it('jenis arsip', () => {
    assert.ok(saringUnit(u, { f: 'ekskul', sm: 'semua', q: '' }).every((x) => x.g === 'ekskul'));
    assert.ok(saringUnit(u, { f: 'pa', sm: 'semua', q: '' }).every((x) => x.g === 'pa'));
  });
  it('semester', () => {
    assert.ok(saringUnit(u, { f: 'semua', sm: 'genap', q: '' }).every((x) => x.sm === 'genap'));
    assert.ok(saringUnit(u, { f: 'semua', sm: 'ganjil', q: '' }).every((x) => x.sm === 'ganjil'));
  });
  it('kata kunci tidak peka huruf: judul, siapa, dan jenis dokumen perangkat', () => {
    assert.ok(saringUnit(u, { f: 'semua', sm: 'semua', q: ' ROBOTIKA ' }).every((x) => /Robotika/.test(x.siapa)));
    assert.equal(saringUnit(u, { f: 'semua', sm: 'semua', q: 'modul ajar' }).length, 1);
    assert.equal(saringUnit(u, { f: 'semua', sm: 'semua', q: 'zzzz' }).length, 0);
    assert.equal(saringUnit(u, { f: 'semua', sm: 'semua', q: 'nilai' }).filter((x) => x.g === 'kelas').length, 2);
  });
});

describe('kelompokSemester', () => {
  const u = susunUnit(MASUKAN());
  it('Genap di atas Ganjil, judul memuat nama tahun, jumlah hanya yang tersedia', () => {
    const k = kelompokSemester(u, { namaTahun: '2026/2027', tampilBelum: false });
    assert.deepEqual(k.map((x) => x.judul), ['Semester Genap 2026/2027', 'Semester Ganjil 2026/2027']);
    assert.deepEqual(k.map((x) => x.tersedia), [4, 5]);
    assert.ok(k.every((g) => g.belum.length === 0));
  });
  it('di dalam semester: rekap kelas, rekap ekskul, lalu perangkat ajar', () => {
    const [, ganjil] = kelompokSemester(u, { namaTahun: '2026/2027', tampilBelum: false });
    assert.deepEqual(ganjil.baris.map((x) => x.g), ['kelas', 'kelas', 'ekskul', 'ekskul', 'pa']);
  });
  it('tampilBelum menaruh unit belum tersedia di bawah yang tersedia', () => {
    const [, ganjil] = kelompokSemester(u, { namaTahun: '2026/2027', tampilBelum: true });
    assert.deepEqual(ganjil.belum.map((x) => x.alasan), ['Belum ada data nilai', 'Belum ada data jurnal', 'Belum ada data absensi']);
  });
  it('semester tanpa unit dilewati; semester tak dikenal memakai labelnya', () => {
    assert.deepEqual(kelompokSemester([], { namaTahun: 'x', tampilBelum: true }), []);
    const lain = susunUnit({ perangkat: [{ ...dok('z', 'ganjil', 'A', 'B', 'C'), semester: { id: 's-x', label: 'Pendek 2026' } }] });
    const k = kelompokSemester(lain, { namaTahun: '2026/2027', tampilBelum: false });
    assert.equal(k[0].judul, 'Pendek 2026');
  });
});

describe('uraiJawabanArsip: tiga bentuk jawaban menjadi satu', () => {
  const TAHUN = [{ id: 'a', nama: '2026/2027', is_aktif: true }];
  it('rekap dan ekskul: tahun_ajaran, tahun_ajaran_dipilih, data', () => {
    const butir = [rekap('o1', 'ganjil', 'IPA', 'X-1')];
    ['rekap', 'ekskul'].forEach((jenis) => {
      const r = uraiJawabanArsip(jenis, { tahun_ajaran: TAHUN, tahun_ajaran_dipilih: 'a', data: butir });
      assert.deepEqual(r.tahun, TAHUN);
      assert.equal(r.dipilih, 'a');
      assert.deepEqual(r.butir, butir);
    });
  });

  it('perangkat ajar: data.tahun_ajaran (aktif), data.dipilih, data.dokumen diurai', () => {
    const r = uraiJawabanArsip('perangkat', {
      data: {
        tahun_ajaran: [{ id: 'a', nama: '2026/2027', aktif: true, jumlah: 1 }],
        dipilih: 'a',
        dokumen: [{
          dokumen_id: 'd1', semester: { id: 's', label: 'Ganjil 2026/2027' }, mapel: { nama: 'IPA' }, kelas: { nama: 'X-1' },
          jenis: { label: 'Silabus' }, status: 'disetujui', versi_terakhir: 2, diunggah_pada: '2026-12-11T11:40:47+07:00',
          pdf: { nama: 's.pdf', ukuran: 10 }, word: null,
        }],
      },
    });
    assert.equal(r.dipilih, 'a');
    assert.equal(r.tahun.length, 1);
    assert.equal(r.butir.length, 1);
    assert.equal(r.butir[0].jenis, 'Silabus');
    assert.equal(r.butir[0].versi, 2);
  });

  it('bentuk menyimpang: kosong, tidak melempar', () => {
    ['rekap', 'ekskul', 'perangkat'].forEach((jenis) => {
      [undefined, null, 'x', [], { data: 'x' }].forEach((badan) => {
        assert.deepEqual(uraiJawabanArsip(jenis, badan), { tahun: [], dipilih: null, butir: [] });
      });
    });
  });
});

describe('ringkasPaket', () => {
  const paket = susunUnit(MASUKAN()).find((x) => x.g === 'pa');
  it('dengan jumlah jenis dan Word', () => {
    assert.equal(ringkasPaket(paket, 8), 'Matematika X RPL 1 · 2 dari 8 dokumen · 1 dengan Word');
  });
  it('tanpa jumlah jenis: jumlah dokumen saja; tanpa Word: bagian Word dibuang', () => {
    assert.equal(ringkasPaket(paket, null), 'Matematika X RPL 1 · 2 dokumen · 1 dengan Word');
    const tanpaWord = susunUnit({ perangkat: [dok('q', 'ganjil', 'IPA', 'X-1', 'Silabus')] })[0];
    assert.equal(ringkasPaket(tanpaWord, undefined), 'IPA X-1 · 1 dokumen');
  });
});

describe('parameterUnduh: unit menjadi argumen unduhan berpembatas', () => {
  const u = susunUnit(MASUKAN());
  it('rekap kelas: jalur per offering dan jenis; kunci sama dengan kunci unit (kunci pembatas unduhan)', () => {
    const jurnal = u.find((x) => x.g === 'kelas' && x.c === 'jurnal' && x.butir.offering_id === 'o1');
    const p = parameterUnduh(jurnal);
    assert.equal(p.jalur, '/api/v1/guru/arsip/rekap/o1/jurnal');
    assert.equal(p.kunci, jurnal.kunci);
    assert.equal(p.asal, jurnal.kunci);
    assert.match(p.judul, /^Jurnal Matematika kelas X RPL 1 \(Ganjil\)$/);
    assert.match(p.namaCadangan, /\.pdf$/);
  });
  it('rekap ekskul: jalur per ekskul, semester, dan jenis; kunci sama dengan kunci unit', () => {
    const absensi = u.find((x) => x.g === 'ekskul' && x.c === 'absensi');
    const p = parameterUnduh(absensi);
    assert.equal(p.jalur, '/api/v1/guru/arsip/ekskul/e1/sem-ganjil/absensi');
    assert.equal(p.kunci, absensi.kunci);
    assert.match(p.judul, /Absensi ekskul Klub Sains/);
    assert.match(p.saranHilang, /ekskul/);
  });
});
