// Aturan murni absensi murid per sesi (web), mengikuti logika aplikasi ponsel. Nama murid di sini karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  daftarSama, drafBerlaku, entriKirim, labelStatus, muridRoster, petaStatus, pilihanMurid, rincianJam, ringkasan, susunBlok,
  tidakHadirJam,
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

describe('daftar terbaru sebelum kirim', () => {
  const tampil = muridRoster(ROSTER);

  it('sama bila murid, status, dan kunci tidak berubah, urutan tidak dihitung', () => {
    assert.equal(daftarSama(tampil, [...tampil].reverse()), true);
    assert.equal(daftarSama(tampil, tampil.slice(1)), false);
    assert.equal(daftarSama(tampil, tampil.map((m) => (m.id === 'c' ? { ...m, statusId: null, terkunci: false } : m))), false);
  });

  it('pilihan murid yang kuncinya berubah atau yang sudah keluar dibuang', () => {
    const kini = tampil.filter((m) => m.id !== 'b').map((m) => (m.id === 'c' ? { ...m, terkunci: false } : m));
    assert.deepEqual(drafBerlaku({ a: { label: 'H' }, b: { label: 'S' }, c: { label: 'I' } }, tampil, kini), { a: { label: 'H' } });
  });
});

describe('isian yang sudah tersimpan', () => {
  const jam = (status) => ({
    data: [
      { siswa_id: 'a', nama: 'Murid A', absensi_mapel_id: `a-${status}`, status_kehadiran_id: status, catatan: null },
      { siswa_id: 'c', nama: 'Murid C', absensi_mapel_id: `c-${status}`, status_kehadiran_id: 3, catatan: null, is_locked: true },
    ],
  });
  const blok = susunBlok(['j1', 'j2'], [jam(1), jam(14)]);
  const ke = (id) => ['j1', 'j2'].indexOf(id) + 1;

  it('status tampil dari jam pertama; perbedaan antar jam ditandai', () => {
    assert.deepEqual(blok.map((m) => [m.id, m.statusId, m.terkunci, m.berbedaAntarJam, m.baris.length]), [
      ['a', 1, false, true, 2], ['c', 3, true, false, 2],
    ]);
  });

  it('rincian per jam memakai nama status asli, sehingga Terlambat tidak disamarkan', () => {
    assert.equal(rincianJam(blok[0], PETA, ke), 'jam ke 1: Hadir; jam ke 2: Terlambat');
    assert.equal(rincianJam(blok[1], PETA, ke), '');
  });

  it('ringkasan tidak hadir per jam; null bila jam itu belum berbaris', () => {
    assert.deepEqual(tidakHadirJam(blok, ['j1'], PETA, ke), [{ id: 'c', nama: 'Murid C', status: 'Sakit' }]);
    assert.equal(tidakHadirJam(blok, ['j9'], PETA, ke), null);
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
});
