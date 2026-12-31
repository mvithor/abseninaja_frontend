// Aturan murni absensi murid per sesi (web), mengikuti logika aplikasi ponsel. Nama murid di sini karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  entriKirim, kecualikanKonflik, labelStatus, muridRoster, petaStatus, pilihanMurid, rencanaUbah, ringkasan,
  saringEntri, sasaranJurnal, selisihServer, susunBeda, susunBlok,
  rincianJam,
} from './aturanAbsensi.js';

const STATUS = [
  { id: 4, nama_status: 'Alpa', is_global: false },
  { id: 1, nama_status: 'Hadir', is_global: true },
  { id: 2, nama_status: 'Izin', is_global: true },
  { id: 3, nama_status: 'Sakit', is_global: true },
  { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
  { id: 12, nama_status: 'Ijin', is_global: false },
  { id: 13, nama_status: 'Dispensasi', is_global: false },
  { id: 14, nama_status: 'Terlambat', is_global: false },
];
const PETA = petaStatus(STATUS);
const ROSTER = [
  { siswa_id: 'a', nama: 'Murid A', status_kehadiran_id: null, catatan: null, is_locked: false },
  { siswa_id: 'b', nama: 'Murid B', status_kehadiran_id: 12, catatan: 'antar surat', is_locked: false },
  { siswa_id: 'c', nama: 'Murid C', status_kehadiran_id: 3, catatan: null, is_locked: true },
  { siswa_id: 'A', nama: 'Murid A ganda', status_kehadiran_id: null, is_locked: false },
];

describe('status kehadiran', () => {
  it('label: hadir dan terlambat H, alias izin, nama lain tidak berlabel', () => {
    assert.deepEqual(
      ['Hadir', 'Terlambat', 'Ijin', 'Sakit', 'Alpha', 'Tanpa Keterangan', 'Dispensasi'].map(labelStatus),
      ['H', 'H', 'I', 'S', 'TK', 'TK', null],
    );
  });

  it('peta: status global didahulukan atas status sekolah bernama sama', () => {
    assert.deepEqual(PETA.id, { H: 1, I: 2, S: 3, TK: 9 });
    assert.equal(PETA.lengkap, true);
    assert.equal(petaStatus(STATUS.slice(0, 2)).lengkap, false);
  });
});

describe('kirim absensi pertama', () => {
  const murid = muridRoster(ROSTER);

  it('murid ganda (id beda huruf) hanya sekali', () => {
    assert.deepEqual(murid.map((m) => m.id), ['a', 'b', 'c']);
  });

  it('yang tidak disentuh dikirim dengan id tersimpan; yang disentuh dengan id master; catatan hanya bila diubah', () => {
    const entri = entriKirim(murid, { a: { label: 'H' } }, PETA);
    assert.deepEqual(entri, [
      { siswa_id: 'a', status_kehadiran_id: 1 },
      { siswa_id: 'b', status_kehadiran_id: 12 },
      { siswa_id: 'c', status_kehadiran_id: 3 },
    ]);
    const bercatatan = entriKirim(murid, { a: { label: 'TK', catatan: '  tidak ada kabar  ' }, b: { catatan: '' }, c: { label: 'H', catatan: 'x' } }, PETA);
    assert.deepEqual(bercatatan, [
      { siswa_id: 'a', status_kehadiran_id: 9, catatan: 'tidak ada kabar' },
      { siswa_id: 'b', status_kehadiran_id: 12, catatan: '' },
      { siswa_id: 'c', status_kehadiran_id: 3 },
    ]);
  });

  it('ringkasan: yang belum dipilih terhitung; pilihan dilepas kembali belum', () => {
    assert.equal(ringkasan(murid, {}, PETA).belum, 1);
    assert.equal(ringkasan(murid, { a: { label: 'H' } }, PETA).belum, 0);
    const r = ringkasan(murid, { a: { label: 'TK' }, b: { label: null } }, PETA);
    assert.equal(r.belum, 1);
    assert.deepEqual([r.total, r.H, r.I, r.S, r.TK], [3, 0, 0, 1, 1]);
    assert.deepEqual(r.tidakHadir.map((t) => `${t.nama} ${t.status}`), ['Murid A TK', 'Murid C S']);
  });

  it('status sekolah di luar H I S TK tetap dibawa apa adanya', () => {
    const lain = muridRoster([{ siswa_id: 'd', nama: 'Murid D', status_kehadiran_id: 13 }]);
    assert.equal(pilihanMurid(lain[0], {}, PETA), null);
    assert.equal(ringkasan(lain, {}, PETA).belum, 0);
    assert.deepEqual(entriKirim(lain, {}, PETA), [{ siswa_id: 'd', status_kehadiran_id: 13 }]);
  });
});

describe('409 sudah berbeda', () => {
  const konflikHarian = [
    { jadwal_pelajaran_id: 'j1', siswa_id: 'a', sebab: 'harian' },
    { jadwal_pelajaran_id: 'j2', siswa_id: 'b', sebab: 'terisi' },
  ];

  it('pasangan (jam, murid) dikeluarkan dari kiriman jam itu saja', () => {
    const kecuali = kecualikanKonflik({}, konflikHarian);
    const entri = [{ siswa_id: 'A' }, { siswa_id: 'b' }];
    assert.deepEqual(saringEntri(kecuali, 'j1', entri), [{ siswa_id: 'b' }]);
    assert.deepEqual(saringEntri(kecuali, 'j2', entri), [{ siswa_id: 'A' }]);
    assert.deepEqual(saringEntri(kecuali, 'j3', entri), entri);
  });

  it('daftar beda: nama, jam ke berapa, nilai tersimpan dan isian', () => {
    const murid = muridRoster(ROSTER);
    const baris = (status) => ({ data: [{ siswa_id: 'b', absensi_mapel_id: 'm', status_kehadiran_id: status }] });
    const beda = susunBeda({
      konflik: [{ jadwal_pelajaran_id: 'j2', siswa_id: 'b', sebab: 'terisi' }],
      jamIds: ['j1', 'j2'], daftar: [baris(12), baris(3)], murid, draf: { b: { label: 'H' } }, peta: PETA,
    });
    assert.deepEqual(beda, [{ id: 'b', nama: 'Murid B', harian: false, jam: [{ ke: 2, nilai: 'Sakit' }], isian: 'Hadir' }]);
  });
});

describe('ubah absensi tersimpan (semua jam satu blok)', () => {
  const jam = (status, ekstra = {}) => ({
    data: [
      { siswa_id: 'a', nama: 'Murid A', absensi_mapel_id: `a-${status}`, status_kehadiran_id: status, catatan: null, ...ekstra },
      { siswa_id: 'c', nama: 'Murid C', absensi_mapel_id: `c-${status}`, status_kehadiran_id: 3, catatan: null, is_locked: true },
    ],
  });
  const blok = susunBlok(['j1', 'j2'], [jam(1), jam(9)]);

  it('status tampil dari jam pertama; perbedaan antar jam ditandai', () => {
    assert.deepEqual(blok.map((m) => [m.id, m.statusId, m.terkunci, m.berbedaAntarJam, m.baris.length]), [
      ['a', 1, false, true, 2], ['c', 3, true, false, 2],
    ]);
  });

  it('hanya yang disentuh, hanya jam yang berbeda, baris terkunci dilewati', () => {
    assert.deepEqual(rencanaUbah(blok, {}, PETA), { entries: [], terkunci: 0, belumAda: [] });
    assert.deepEqual(rencanaUbah(blok, { a: { label: 'H' } }, PETA).entries, [{ absensi_mapel_id: 'a-9', status_kehadiran_id: 1 }]);
    assert.deepEqual(rencanaUbah(blok, { a: { catatan: 'pulang' } }, PETA).entries, [
      { absensi_mapel_id: 'a-1', catatan: 'pulang' }, { absensi_mapel_id: 'a-9', catatan: 'pulang' },
    ]);
    assert.deepEqual(rencanaUbah(blok, { c: { label: 'H' } }, PETA), { entries: [], terkunci: 2, belumAda: [] });
  });

  it('dikoreksi di tempat lain sejak dimuat: tidak ikut ditimpa', () => {
    const baru = susunBlok(['j1', 'j2'], [jam(2), jam(9)]);
    const ke = (id) => ['j1', 'j2'].indexOf(id) + 1;
    assert.deepEqual(selisihServer(blok, baru, { a: { label: 'S' } }, PETA, ke).map((x) => x.id), ['a']);
    assert.deepEqual(selisihServer(blok, blok, { a: { label: 'S' } }, PETA, ke), []);
  });
});

describe('sasaran jurnal sesudah absensi', () => {
  it('satu jam tertulis: jurnal jam itu saja; beberapa jam: satu blok', () => {
    assert.deepEqual(sasaranJurnal(['j1'], 'j1'), { jadwal_pelajaran_id: 'j1', apply_block: false });
    assert.deepEqual(sasaranJurnal(['j1', 'j2'], 'j1'), { jadwal_pelajaran_id: 'j1', apply_block: true });
    assert.deepEqual(sasaranJurnal(['j2', 'j3'], 'j1'), { jadwal_pelajaran_id: 'j2', apply_block: true });
    assert.deepEqual(sasaranJurnal(null, 'j1'), { jadwal_pelajaran_id: 'j1', apply_block: true });
  });
});

describe('Hadir ditulis dengan id Hadir', () => {
  const peta = petaStatus([
    { id: 1, nama_status: 'Terlambat', is_global: true }, { id: 5, nama_status: 'Hadir', is_global: false },
    { id: 2, nama_status: 'Izin', is_global: true }, { id: 3, nama_status: 'Sakit', is_global: true },
    { id: 8, nama_status: 'Alpa', is_global: true }, { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
  ]);

  it('nama yang persis didahulukan atas alias ber-id lebih kecil', () => {
    assert.deepEqual(peta.id, { H: 5, I: 2, S: 3, TK: 9 });
    assert.equal(peta.label['1'], 'H');
  });

  it('pilihan H pada baris Terlambat mengganti idnya', () => {
    const murid = susunBlok(['j1'], [{ data: [{ siswa_id: 'a', absensi_mapel_id: 'm', status_kehadiran_id: 1 }] }]);
    assert.deepEqual(rencanaUbah(murid, { a: { label: 'H' } }, peta).entries, [{ absensi_mapel_id: 'm', status_kehadiran_id: 5 }]);
  });
});

describe('baris yang belum pernah dilihat guru', () => {
  const peta = petaStatus([{ id: 1, nama_status: 'Hadir' }, { id: 2, nama_status: 'Izin' }, { id: 3, nama_status: 'Sakit' }, { id: 9, nama_status: 'Alpa' }]);
  const blokDari = (...jam) => susunBlok(['j1', 'j2'], jam.map((c, i) => ({
    data: c === null ? [] : [{ siswa_id: 'a', absensi_mapel_id: `m${i}`, status_kehadiran_id: 1, catatan: c }],
  })));

  it('catatan tidak ditulis ke baris baru tanpa persetujuan', () => {
    const selisih = selisihServer(blokDari('', null), blokDari('', 'dari ponsel'), { a: { catatan: 'dari web' } }, peta, (j) => j);
    assert.deepEqual(selisih.map((x) => x.jam.map((j) => j.ke)), [['j2']]);
  });
});

describe('nama status asli', () => {
  it('Hadir dan Terlambat tidak disamarkan pada rincian per jam', () => {
    const peta = petaStatus([{ id: 1, nama_status: 'Hadir' }, { id: 4, nama_status: 'Terlambat' }]);
    const m = { baris: [{ jam: 'j1', statusId: 1, catatan: '' }, { jam: 'j2', statusId: 4, catatan: '' }] };
    assert.equal(rincianJam(m, peta, (id) => Number(id.slice(1))), 'jam ke 1: Hadir; jam ke 2: Terlambat');
  });
});
