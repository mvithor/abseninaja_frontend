// K7 butir B: sel Tugas dan Nilai berisi data nyata dari baris daftar (`tugas`, `nilai`, `memenuhi_batas`); keadaan on/off dan
// chip "Memenuhi batas" mengikuti `memenuhi_batas`, bukan angka mentah. Nama murid di berkas ini rekaan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { indikatorPerhatian, susunDaftarPerhatian } from './aturanKepalaSekolah.js';

const TUGAS = { jatuh_tempo: 5, tidak_dikumpulkan: 4, persen: 80, per_mapel: [{ mapel: 'Matematika', jatuh_tempo: 3, tidak_dikumpulkan: 2 }, { mapel: 'Biologi', jatuh_tempo: 2, tidak_dikumpulkan: 2 }] };
const NILAI = {
  jumlah_mapel_dinilai: 4,
  di_bawah_kktp: 3,
  mapel: [
    { mapel: 'Biologi', nilai: 50, kktp: 70, di_bawah: true },
    { mapel: 'Fisika', nilai: 70, kktp: 75, di_bawah: true },
    { mapel: 'Kimia', nilai: 60, kktp: 65, di_bawah: true },
    { mapel: 'Matematika', nilai: 80, kktp: 75, di_bawah: false },
  ],
};
const MEMENUHI = { tanpa_keterangan: true, tugas: true, nilai: true };
const murid = (ubah = {}) => ({
  siswa_id: 1, nama: 'Murid Rekaan', kelas: 'X-A', jumlah: 3, hari_sekolah: null, bulan: null, persen_alpa: null, tugas: TUGAS, nilai: NILAI, memenuhi_batas: MEMENUHI, ...ubah,
});
const sel = (jenis, ubah) => indikatorPerhatian(jenis, susunDaftarPerhatian({ data: [murid(ubah)], meta: { jenis, jendela_hari_sekolah: 5 } }).baris[0]);
const ringkas = (s) => [s.label, s.nilai, s.satuan, s.sub, s.aktif];

describe('sel Tugas tidak dikumpulkan', () => {
  it('angka tidak dikumpulkan, "dari N tugas", subteks persen dari tugas jatuh tempo', () => {
    assert.deepEqual(ringkas(sel('beruntun')[1]), ['Tugas tidak dikumpulkan', '4', 'dari 5 tugas', '80% dari tugas jatuh tempo', true]);
  });

  it('persen tidak bulat dibulatkan di web (66,67 menjadi 67%)', () => {
    const [, t] = sel('beruntun', { tugas: { ...TUGAS, jatuh_tempo: 3, tidak_dikumpulkan: 2, persen: 66.66666666666667 }, memenuhi_batas: { ...MEMENUHI, tugas: false } });
    assert.deepEqual([t.nilai, t.satuan, t.sub, t.aktif], ['2', 'dari 3 tugas', '67% dari tugas jatuh tempo', false]);
  });

  it('tugas null: "-" dengan "Belum ada tugas", tidak aktif, tanpa chip walau memenuhi_batas keliru true', () => {
    const [, t] = sel('beruntun', { tugas: null });
    assert.deepEqual([t.nilai, t.satuan, t.sub, t.aktif], ['-', '', 'Belum ada tugas', false]);
  });

  it('0 tidak dikumpulkan tetap angka 0, bukan "-"', () => {
    const [, t] = sel('beruntun', { tugas: { ...TUGAS, tidak_dikumpulkan: 0, persen: 0 }, memenuhi_batas: { ...MEMENUHI, tugas: false } });
    assert.deepEqual([t.nilai, t.sub, t.aktif], ['0', '0% dari tugas jatuh tempo', false]);
  });

  it('persen tidak terbaca: subteks dibuang, bukan "NaN%"', () => {
    const [, t] = sel('beruntun', { tugas: { ...TUGAS, persen: null } });
    assert.equal(t.sub, '');
  });
});

describe('sel Nilai di bawah KKTP', () => {
  it('jumlah di bawah KKTP, "dari N mapel", dua nama mapel dan "dan N lainnya" menurut urutan server', () => {
    assert.deepEqual(ringkas(sel('beruntun')[2]), ['Nilai di bawah KKTP', '3', 'dari 4 mapel', 'Biologi, Fisika, dan 1 lainnya', true]);
  });

  it('tepat dua mapel: dua nama tanpa "lainnya"; satu mapel: satu nama', () => {
    const dua = { jumlah_mapel_dinilai: 2, di_bawah_kktp: 2, mapel: NILAI.mapel.slice(0, 2) };
    assert.equal(sel('beruntun', { nilai: dua })[2].sub, 'Biologi, Fisika');
    const satu = { jumlah_mapel_dinilai: 2, di_bawah_kktp: 1, mapel: [NILAI.mapel[0], NILAI.mapel[3]] };
    assert.equal(sel('beruntun', { nilai: satu })[2].sub, 'Biologi');
  });

  it('semua mencapai: 0 dan "Semua mapel mencapai KKTP"', () => {
    const [, , n] = sel('beruntun', { nilai: { jumlah_mapel_dinilai: 2, di_bawah_kktp: 0, mapel: [NILAI.mapel[3], { mapel: 'IPS', nilai: 90, kktp: 70, di_bawah: false }] }, memenuhi_batas: { ...MEMENUHI, nilai: false } });
    assert.deepEqual([n.nilai, n.satuan, n.sub, n.aktif], ['0', 'dari 2 mapel', 'Semua mapel mencapai KKTP', false]);
  });

  it('KKTP null: mapel itu tidak disebut di bawah KKTP dan tidak dihitung', () => {
    const [, , n] = sel('beruntun', { nilai: { jumlah_mapel_dinilai: 1, di_bawah_kktp: 0, mapel: [{ mapel: 'Pemrograman Web', nilai: 55, kktp: null, di_bawah: false }, { mapel: 'IPS', nilai: 90, kktp: 70, di_bawah: false }] }, memenuhi_batas: { ...MEMENUHI, nilai: false } });
    assert.deepEqual([n.nilai, n.satuan, n.sub], ['0', 'dari 1 mapel', 'Semua mapel mencapai KKTP']);
  });

  it('semua mapel tanpa KKTP (0 dinilai): "-" dan "KKTP belum diisi", bukan "0 dari 0"', () => {
    const [, , n] = sel('beruntun', { nilai: { jumlah_mapel_dinilai: 0, di_bawah_kktp: 0, mapel: [{ mapel: 'Pemrograman Web', nilai: 55, kktp: null, di_bawah: false }] }, memenuhi_batas: { ...MEMENUHI, nilai: false } });
    assert.deepEqual([n.nilai, n.satuan, n.sub, n.aktif], ['-', '', 'KKTP belum diisi', false]);
  });

  it('nilai null: "-" dengan "Belum ada penilaian"', () => {
    const [, , n] = sel('beruntun', { nilai: null });
    assert.deepEqual([n.nilai, n.satuan, n.sub, n.aktif], ['-', '', 'Belum ada penilaian', false]);
  });
});

describe('status on/off dan chip dari memenuhi_batas', () => {
  it('campuran: tiap sel mengikuti kuncinya sendiri', () => {
    const s = sel('tinggi', { memenuhi_batas: { tanpa_keterangan: false, tugas: true, nilai: false } });
    assert.deepEqual(s.map((x) => x.aktif), [false, true, false]);
  });

  it('angka besar tanpa memenuhi_batas tidak menyala (bukan turunan angka mentah)', () => {
    const s = sel('beruntun', { memenuhi_batas: { tanpa_keterangan: false, tugas: false, nilai: false }, jumlah: 9 });
    assert.deepEqual(s.map((x) => x.aktif), [false, false, false]);
  });

  it('daftar tugas dan nilai: sel pertama "-" bila tanpa angka, tetapi tetap menyala bila memenuhi batas tanpa keterangan', () => {
    ['tugas', 'nilai'].forEach((jenis) => {
      const [a, t, n] = sel(jenis, { memenuhi_batas: { tanpa_keterangan: true, tugas: true, nilai: false } });
      assert.deepEqual([a.nilai, a.aktif, t.aktif, n.aktif], ['-', true, true, false]);
    });
  });

  it('terlambat: sel pertama menyala karena daftarnya, terlepas dari memenuhi_batas.tanpa_keterangan', () => {
    const [a] = sel('terlambat', { memenuhi_batas: { tanpa_keterangan: false, tugas: false, nilai: false } });
    assert.deepEqual([a.label, a.aktif], ['Terlambat', true]);
  });

  it('tanpa objek memenuhi_batas (jawaban lama): sel tanpa keterangan menurut daftar, tugas dan nilai mati', () => {
    const s = sel('beruntun', { memenuhi_batas: undefined });
    assert.deepEqual(s.map((x) => x.aktif), [true, false, false]);
  });
});

describe('susunDaftarPerhatian membawa tugas, nilai, memenuhi_batas', () => {
  it('rincian per mapel dibawa untuk panel; bentuk rusak menjadi null', () => {
    const [b] = susunDaftarPerhatian({ data: [murid()], meta: { jenis: 'tugas' } }).baris;
    assert.equal(b.tugas.perMapel.length, 2);
    assert.deepEqual(b.nilai.mapel[0], { mapel: 'Biologi', nilai: 50, kktp: 70, diBawah: true });
    assert.deepEqual(b.memenuhi, MEMENUHI);
    const [c] = susunDaftarPerhatian({ data: [murid({ tugas: 'x', nilai: [], memenuhi_batas: 3 })], meta: { jenis: 'tugas' } }).baris;
    assert.deepEqual([c.tugas, c.nilai, c.memenuhi], [null, null, null]);
  });
});
