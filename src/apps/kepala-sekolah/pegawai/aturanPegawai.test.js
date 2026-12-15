import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { csvPegawai, hitungPegawai, menitTerlambat, susunPetak, urutPegawai } from './aturanPegawai.js';

const p = (nama, kategori, status, ubah = {}) => ({ pegawai_id: nama, nama, kategori, status, ...ubah });
const DAFTAR = [
  p('Ani', 'Staf', 'HADIR'), p('Budi', 'Guru', 'BELUM_PRESENSI'), p('=Cici', 'Guru', 'TERLAMBAT', { terlambat_menit: 19 }),
  p('Dodi', 'Tata Usaha', 'IZIN'), p('Eka', 'Guru', 'TERLAMBAT', { terlambat_menit: 42 }), p('Fani', 'Satpam', 'SAKIT'),
];

describe('rekap pegawai menurut rancangan', () => {
  it('urutan daftar: belum presensi, terlambat (terlama dulu), izin, sakit, hadir', () => {
    assert.deepEqual(urutPegawai(DAFTAR).map((b) => b.nama), ['Budi', 'Eka', '=Cici', 'Dodi', 'Fani', 'Ani']);
  });
  it('petak dikelompokkan: Guru, Tata Usaha, Staf, lalu kategori lain', () => {
    assert.deepEqual(susunPetak(DAFTAR).map((g) => [g.kategori, g.anggota.length]), [['Guru', 3], ['Tata Usaha', 1], ['Staf', 1], ['Satpam', 1]]);
  });
  it('jumlah dan persen per status dari daftar', () => {
    const h = hitungPegawai(DAFTAR);
    assert.deepEqual(h.map((s) => [s.kunci, s.jumlah]), [['HADIR', 1], ['TERLAMBAT', 2], ['IZIN', 1], ['SAKIT', 1], ['BELUM_PRESENSI', 1]]);
    assert.equal(h[1].persen, 33);
    assert.deepEqual(hitungPegawai([p('x', 'Guru', 'LIBUR')]).map((s) => [s.kunci, s.jumlah]), [['LIBUR', 1]]);
  });
  it('legenda memuat Libur bila ada, sehingga jumlahnya sama dengan banyak petak', () => {
    const daftar = [p('a', 'Guru', 'HADIR'), p('b', 'Guru', 'LIBUR'), p('c', 'Staf', 'IZIN')];
    const h = hitungPegawai(daftar);
    assert.equal(h.find((s) => s.kunci === 'LIBUR')?.jumlah, 1);
    assert.equal(h.reduce((n, s) => n + s.jumlah, 0), daftar.length);
  });
  it('menit terlambat hanya bila lebih dari nol', () => {
    assert.equal(menitTerlambat({ terlambat_menit: 42 }), '42 mnt');
    assert.equal(menitTerlambat({ terlambat_menit: 0 }), '-');
    assert.equal(menitTerlambat({}), '-');
  });
  it('unduhan: baris yang tampil, rumus dinetralkan', () => {
    const csv = csvPegawai([DAFTAR[2]], '2026-12-15', 'Asia/Jakarta');
    assert.match(csv, /"'=Cici","Guru","Terlambat"/);
    assert.equal(csv.trim().split('\r\n').length, 4);
  });
});
