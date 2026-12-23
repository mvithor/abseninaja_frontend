import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { csvPegawai, hitungPegawai, menitTerlambat, susunPerhatian, susunPetak, susunTerlambat, urutPegawai } from './aturanPegawai.js';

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

describe('terlambat berulang dan perlu perhatian (K3-D)', () => {
  const TERLAMBAT = {
    hari: 14,
    daftar: [
      { pegawai_id: 'a', nama: 'Mira', jabatan: 'Guru', kali_terlambat: 6 },
      { pegawai_id: 'b', nama: 'Ahmad', jabatan: 'Petugas', kali_terlambat: 3 },
      { pegawai_id: 'c', nama: 'Dani', jabatan: null, kali_terlambat: 2 },
      { pegawai_id: 'd', nama: 'Eko', kali_terlambat: 0 },
      { pegawai_id: 'e', nama: 'Bayu', kali_terlambat: 3 },
    ],
  };
  const REKAP = [
    { pegawai_id: 'a', nama: 'Mira', status: 'HADIR' },
    { pegawai_id: 'b', nama: 'Ahmad', status: 'TERLAMBAT' },
    { pegawai_id: 'x', nama: 'Zaki', status: 'BELUM_PRESENSI' },
    { pegawai_id: 'y', nama: 'Citra', status: 'BELUM_PRESENSI' },
  ];

  it('susunTerlambat: hanya yang terlambat tiga kali atau lebih, terbanyak dulu, lalu nama', () => {
    const r = susunTerlambat(TERLAMBAT);
    assert.deepEqual(r.map((x) => [x.pegawai_id, x.kali]), [['a', 6], ['b', 3], ['e', 3]]);
    assert.equal(r[0].teks, 'Terlambat 6 kali dalam 14 hari');
  });

  it('susunTerlambat: tanpa data atau bentuk asing menjadi daftar kosong; jendela dari server', () => {
    assert.deepEqual(susunTerlambat(undefined), []);
    assert.deepEqual(susunTerlambat({ daftar: 'x' }), []);
    assert.equal(susunTerlambat({ hari: 30, daftar: [{ pegawai_id: 1, nama: 'A', kali_terlambat: 3 }] })[0].teks, 'Terlambat 3 kali dalam 30 hari');
    assert.equal(susunTerlambat({ daftar: [{ pegawai_id: 1, nama: 'A', kali_terlambat: 3 }] })[0].teks, 'Terlambat 3 kali dalam 14 hari');
  });

  it('susunPerhatian: belum presensi dulu (nama), lalu terlambat berulang; baris rekap dilampirkan bila ada', () => {
    const r = susunPerhatian(REKAP, susunTerlambat(TERLAMBAT));
    assert.deepEqual(r.map((x) => [x.pegawai_id, x.jenis, x.teks]), [
      ['y', 'belum', 'Belum presensi'], ['x', 'belum', 'Belum presensi'],
      ['a', 'terlambat', 'Terlambat 6 kali dalam 14 hari'], ['b', 'terlambat', 'Terlambat 3 kali dalam 14 hari'], ['e', 'terlambat', 'Terlambat 3 kali dalam 14 hari'],
    ]);
    assert.equal(r[2].baris.status, 'HADIR');
    assert.equal(r[3].baris.status, 'TERLAMBAT');
    assert.deepEqual(r[4].baris, { pegawai_id: 'e', nama: 'Bayu', jabatan: null });
  });

  it('susunPerhatian tanpa data terlambat: hanya belum presensi (seperti sebelumnya)', () => {
    assert.deepEqual(susunPerhatian(REKAP, null).map((x) => x.pegawai_id), ['y', 'x']);
    assert.deepEqual(susunPerhatian(REKAP, []).map((x) => x.pegawai_id), ['y', 'x']);
  });
});
