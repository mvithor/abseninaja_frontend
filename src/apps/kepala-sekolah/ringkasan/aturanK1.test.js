import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { keteranganJumlah, susunPerKelas, susunTren } from '../aturanKepalaSekolah.js';
import { muridHariIni } from './aturanRingkasan.js';
import { garisMurid, jumlahHari, persenHadir, susunGabungan, susunHitungan, susunKelas, totalMuridUntukHitungan, umurTertua } from './aturanK1.js';

const HARI = { sifat: 'efektif', tanggal: '2026-12-15' };

describe('murid hari ini (K1)', () => {
  it('memakai hadir_termasuk_terlambat dan murid_wajib, bukan hadir atau murid_terdaftar', () => {
    const m = muridHariIni({
      hadir: 700, hadir_termasuk_terlambat: 720, terlambat: 20, murid_wajib: 800, murid_terdaftar: 900, belum_tercatat: 10,
    }, HARI);
    assert.deepEqual(m, { keadaan: 'angka', hadir: 720, terlambat: 20, wajib: 800, belum: 10, persen: 90 });
  });
  it('tanpa bidang itu angkanya tidak ada, bukan nol', () => {
    const m = muridHariIni({ hadir: 700, terlambat: 20 }, HARI);
    assert.equal(m.hadir, null);
    assert.equal(m.persen, null);
  });
  it('persen null bila murid wajib nol atau tidak diketahui', () => {
    assert.equal(persenHadir(0, 0), null);
    assert.equal(persenHadir(null, 10), null);
    assert.equal(persenHadir(1, 3), 33.3);
  });
});

describe('garis 7 titik', () => {
  const titik = (tanggal, hadir, wajib = 100) => ({ tanggal, hadir, total: wajib, libur: false });
  it('tujuh hari sekolah terakhir sampai hari ini, hari libur dilewati, selisih dari hari sekolah sebelumnya', () => {
    const daftar = [...['01', '02', '03', '04', '07', '08', '09', '10', '11', '14'].map((d) => titik(`2026-12-${d}`, 90)),
      { tanggal: '2026-12-12', libur: true, hadir: null, total: null }, titik('2026-12-15', 93)];
    const g = garisMurid(daftar, '2026-12-15', 92);
    assert.equal(g.nilai.length, 7);
    assert.equal(g.nilai.at(-1), 92);
    assert.equal(g.selisih, 2);
    assert.equal(g.sebelum, '2026-12-14');
  });
  it('tanpa angka hari ini tidak ada selisih', () => {
    assert.equal(garisMurid([titik('2026-12-14', 90)], '2026-12-15', null).selisih, null);
  });
});

describe('tren dan per kelas memakai nama bidang K1', () => {
  it('tren: tanpa_keterangan dan murid_wajib', () => {
    const [t] = susunTren([{ tanggal: '2026-12-14', hadir: 90, terlambat: 5, sakit: 2, izin: 3, tanpa_keterangan: 5, murid_wajib: 100, belum_tercatat: 0 }]).titik;
    assert.equal(t.alpa, 5);
    assert.equal(t.total, 100);
  });
  it('per kelas: persen, zona, peringkat terendah, donat, dan tingkat; kelas libur atau tanpa data tidak dihitung', () => {
    const { baris } = susunPerKelas({
      data: [
        { kelas_id: 1, kelas: 'X A', tingkat_id: 1, tingkat: 'X', murid_wajib: 30, hadir: 24, sakit: 1, izin: 1, tanpa_keterangan: 4, belum_tercatat: 0 },
        { kelas_id: 2, kelas: 'X B', tingkat_id: 1, tingkat: 'X', murid_wajib: 30, hadir: 30, sakit: 0, izin: 0, tanpa_keterangan: 0, belum_tercatat: 0 },
        { kelas_id: 3, kelas: 'XI A', tingkat_id: 2, tingkat: 'XI', murid_wajib: 25, hadir: 22, sakit: 1, izin: 0, tanpa_keterangan: 0, belum_tercatat: 2 },
        { kelas_id: 4, kelas: 'XI B', tingkat_id: 2, tingkat: 'XI', libur: true, murid_wajib: null, hadir: null, tanpa_keterangan: null },
      ],
    });
    const k = susunKelas(baris);
    assert.deepEqual(k.pantau.map((b) => [b.kelas, b.persen, b.zona]), [['X A', 80, 'r'], ['XI A', 88, 'w']]);
    assert.deepEqual(k.donat, { baik: 1, dipantau: 1, rendah: 1, libur: 1, tanpa: 0 });
    assert.deepEqual(k.tingkat.map((t) => [t.nama, t.persen]), [['X', 90], ['XI', 88]]);
    assert.equal(k.semua.find((b) => b.kelas === 'XI A').tidakHadir, 1);
    assert.equal(k.semua.find((b) => b.kelas === 'XI B').persen, null);
  });
});

describe('perlu perhatian dan izin', () => {
  it('jumlah beruntun dibaca sebagai "N kali dalam 5 hari sekolah"', () => {
    assert.equal(keteranganJumlah('beruntun', { jumlah: 2 }), '2 kali dalam 5 hari sekolah');
    assert.equal(keteranganJumlah('beruntun', { jumlah: null }), '-');
  });
  it('umur izin tertua dalam hari menurut zona sekolah; tanpa waktu null', () => {
    assert.equal(umurTertua({ murid: '2026-12-13T02:00:00Z', pegawai: null }, '2026-12-15', 'Asia/Jakarta'), 2);
    assert.equal(umurTertua({ murid: '2026-12-14T20:00:00Z', pegawai: '2026-12-14T02:00:00Z' }, '2026-12-15', 'Asia/Jakarta'), 1);
    assert.equal(umurTertua({ murid: null, pegawai: null }, '2026-12-15', 'Asia/Jakarta'), null);
    assert.equal(umurTertua(undefined, '2026-12-15'), null);
  });
});

describe('angka sehari dari per kelas', () => {
  const kelas = (tambah) => ({ wajib: 30, hadir: 27, terlambat: 2, sakit: 1, izin: 1, alpa: 1, belum: 0, ...tambah });
  it('dijumlahkan; kelas tanpa data tidak ikut dan disebut jumlahnya', () => {
    const j = jumlahHari([kelas(), kelas({ hadir: 30, sakit: 0, izin: 0, alpa: 0 }), { wajib: null, hadir: null }]);
    assert.deepEqual([j.hadir, j.wajib, j.terlambat, j.alpa, j.tanpa, j.persen], [57, 60, 4, 1, 1, 95]);
  });
  it('satu bidang null di satu kelas membuat jumlah bidang itu tidak diketahui, bukan lebih kecil', () => {
    assert.equal(jumlahHari([kelas(), kelas({ sakit: null })]).sakit, null);
  });
  it('tanpa satu pun kelas berdata semuanya null', () => {
    const j = jumlahHari([]);
    assert.deepEqual([j.hadir, j.wajib, j.persen], [null, null, null]);
  });
});

describe('hitungan perlu perhatian', () => {
  it('jumlah dan hari paling banyak; cacah tindak lanjut tidak dibawa; yang tidak dikirim tetap null', () => {
    const h = susunHitungan({
      total_murid: 10, per_jenis: { beruntun: 3, tinggi: 4, terlambat: 5 },
      tindak_lanjut: { BELUM: 4, DITERUSKAN_WALI_KELAS: 3, DITERUSKAN_BK: 1, SELESAI: 2 }, di_dua_daftar_atau_lebih: 2,
      kelas_terbanyak: [{ kelas_id: 1, kelas: 'X A', jumlah: 4 }], pola_hari: [{ hari: 1, nama: 'Senin', jumlah: 9 }, { hari: 2, nama: 'Selasa', jumlah: 4 }], hari_sekolah_pola: 20,
    });
    assert.deepEqual([h.total, h.ganda], [10, 2]);
    for (const kunci of ['belum', 'diteruskan', 'bk', 'selesai', 'persenDitangani']) assert.equal(kunci in h, false, kunci);
    assert.equal(h.puncak.nama, 'Senin');
    const kosong = susunHitungan({});
    assert.deepEqual([kosong.total, kosong.ganda, kosong.puncak, kosong.kelas.length], [null, null, null, 0]);
  });
});

describe('rata-rata dan pita peringkat guru', () => {
  it('dibaca dari meta; urutan pita tetap; tanpa bidangnya tidak ada angka karangan', () => {
    const g = susunGabungan({ rata_gabungan: 86.4, pita_gabungan: { '90_100': 12, '80_89': 20, '70_79': 5, di_bawah_70: 0 } });
    assert.equal(g.rata, 86.4);
    assert.deepEqual(g.pita.map((p) => p.jumlah), [12, 20, 5, 0]);
    assert.deepEqual(susunGabungan({}), { rata: null, pita: null });
    assert.equal(susunGabungan({ rata_gabungan: null, pita_gabungan: { '90_100': 1 } }).pita[1].jumlah, null);
  });
});

describe('"N dari M murid": M hanya bila masuk akal', () => {
  it('M sah dan tidak kurang dari N dipakai; selain itu tidak ada (jangan "9 dari 8")', () => {
    assert.equal(totalMuridUntukHitungan({ murid_terdaftar: 20, murid_wajib: 18 }, 9), 20);
    assert.equal(totalMuridUntukHitungan({ murid_wajib: 9 }, 9), 9, 'sama dengan N masih sah');
    assert.equal(totalMuridUntukHitungan({ murid_terdaftar: 8 }, 9), null, 'M < N');
    assert.equal(totalMuridUntukHitungan({ murid_terdaftar: 0 }, 0), null, 'nol');
    assert.equal(totalMuridUntukHitungan({ status: 'galat', murid_terdaftar: 50 }, 9), null, 'blok galat');
    assert.equal(totalMuridUntukHitungan({ status: 'belum_diatur' }, 9), null);
    assert.equal(totalMuridUntukHitungan(null, 9), null);
    assert.equal(totalMuridUntukHitungan({ murid_terdaftar: '20' }, 9), null, 'bukan angka');
    assert.equal(totalMuridUntukHitungan({ murid_terdaftar: 20 }, null), null, 'N tidak diketahui');
  });
});
