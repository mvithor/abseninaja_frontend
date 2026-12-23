import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  labelHariLibur, labelRentang, petakBulan, pilihHari, pintasanJadwal, pintasanJurnal,
} from './hariBk.js';

describe('label hari libur dari /guru-bk/konteks', () => {
  it('tampil hanya bila libur benar', () => {
    assert.equal(labelHariLibur({ tanggal: '2027-01-31', libur: true, keterangan: null }), 'Hari libur, Minggu 31 Jan 2027');
    assert.equal(labelHariLibur({ tanggal: '2027-02-01', libur: false, keterangan: null }), null);
  });

  it('tidak tampil bila kalender gagal dibaca, server lama, atau tanggalnya rusak', () => {
    assert.equal(labelHariLibur(null), null);
    assert.equal(labelHariLibur(undefined), null);
    assert.equal(labelHariLibur({ libur: true }), null);
  });
});

describe('rentang tanggal pemilih BK', () => {
  it('menulis bulan dan tahun hanya bila berbeda', () => {
    assert.equal(labelRentang('2026-12-14', '2026-12-20'), '14 – 20 Des 2026');
    assert.equal(labelRentang('2026-11-30', '2026-12-06'), '30 Nov – 6 Des 2026');
    assert.equal(labelRentang('2026-12-28', '2027-01-03'), '28 Des 2026 – 3 Jan 2027');
    assert.equal(labelRentang('2026-12-23', '2026-12-23'), 'Rabu, 23 Des 2026');
  });

  it('petak bulan berupa pekan penuh mulai Senin', () => {
    const desember = petakBulan('2026-12-23');
    assert.equal(desember.length, 35);
    assert.equal(desember[0], '2026-11-30');
    assert.equal(desember.at(-1), '2027-01-03');
    assert.equal(petakBulan('2027-08-01').length, 42);
    assert.equal(petakBulan('2027-02-01').length, 28);
  });

  it('pilihan cepat Jadwal dan Jurnal mengikuti hari sekolah', () => {
    assert.deepEqual(
      pintasanJadwal('2026-12-31').map((p) => [p.kunci, p.dari, p.sampai]),
      [
        ['hari', '2026-12-31', '2026-12-31'],
        ['besok', '2027-01-01', '2027-01-01'],
        ['minggu', '2026-12-28', '2027-01-03'],
        ['pekan', '2027-01-04', '2027-01-10'],
        ['bulan', '2026-12-01', '2026-12-31'],
      ],
    );
    const jurnal = Object.fromEntries(pintasanJurnal('2027-01-02').map((p) => [p.kunci, [p.dari, p.sampai]]));
    assert.deepEqual(jurnal.kemarin, ['2027-01-01', '2027-01-01']);
    assert.deepEqual(jurnal['30'], ['2026-12-04', '2027-01-02']);
    assert.deepEqual(jurnal.semua, [null, null]);
  });

  it('klik kedua menutup rentang dan menukar ujung yang terbalik', () => {
    const awal = pilihHari({ dari: null, sampai: null, menunggu: false }, '2026-12-20');
    assert.deepEqual([awal.dari, awal.sampai, awal.menunggu], ['2026-12-20', null, true]);
    const jadi = pilihHari(awal, '2026-12-14');
    assert.deepEqual([jadi.dari, jadi.sampai, jadi.menunggu], ['2026-12-14', '2026-12-20', false]);
    const ulang = pilihHari(jadi, '2026-12-25');
    assert.deepEqual([ulang.dari, ulang.sampai, ulang.menunggu], ['2026-12-25', null, true]);
  });
});
