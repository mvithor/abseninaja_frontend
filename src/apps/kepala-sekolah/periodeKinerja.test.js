// Periode Kinerja Guru (K3): bulan berjalan, 3 bulan terakhir, semester ini. Semua menurut tanggal sekolah dan
// berakhir kemarin; semester yang belum mulai atau belum diatur tidak menjadi pilihan dan tidak pernah dikirim.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bacaSemester, daftarPeriode, kemarin, maksHariPeriode, rentangPeriode } from './periodeKinerja.js';
import { geserHari } from '../agenda-akademik/aturanAgenda.js';

const SEM = { mulai: '2026-07-13', selesai: '2026-12-19' };

describe('rentang per periode', () => {
  it('kemarin dihitung dari tanggal sekolah, lintas bulan dan tahun', () => {
    assert.equal(kemarin('2026-12-15'), '2026-12-14');
    assert.equal(kemarin('2027-01-01'), '2026-12-31');
  });

  it('bulan berjalan: tanggal 1 sampai kemarin', () => {
    assert.deepEqual(rentangPeriode('bulan', { hariIni: '2026-12-15' }), { dari: '2026-12-01', sampai: '2026-12-14' });
  });

  it('bulan berjalan pada tanggal 1: tetap rentang sah (server menjawab periode kosong), tidak terbalik', () => {
    assert.deepEqual(rentangPeriode('bulan', { hariIni: '2026-12-01' }), { dari: '2026-12-01', sampai: '2026-12-01' });
  });

  it('3 bulan terakhir: tanggal yang sama 3 bulan sebelum sampai, ditambah 1 hari, sampai kemarin', () => {
    assert.deepEqual(rentangPeriode('tiga-bulan', { hariIni: '2026-12-15' }), { dari: '2026-09-15', sampai: '2026-12-14' });
    assert.deepEqual(rentangPeriode('tiga-bulan', { hariIni: '2027-01-01' }), { dari: '2026-10-01', sampai: '2026-12-31' });
  });

  it('3 bulan terakhir: akhir bulan yang tidak ada di bulan tujuan dipangkas ke akhir bulan itu', () => {
    // sampai 31 Mei: 3 bulan sebelumnya 28 Feb (2026 bukan kabisat), ditambah 1 hari.
    assert.deepEqual(rentangPeriode('tiga-bulan', { hariIni: '2026-06-01' }), { dari: '2026-03-01', sampai: '2026-05-31' });
  });

  it('3 bulan terakhir selalu muat dalam batas 200 hari', () => {
    const r = rentangPeriode('tiga-bulan', { hariIni: '2026-12-15' });
    const hari = (Date.parse(r.sampai) - Date.parse(r.dari)) / 864e5 + 1;
    assert.ok(hari <= 200);
  });

  it('semester ini: tanggal mulai sampai yang lebih awal antara kemarin dan tanggal selesai', () => {
    assert.deepEqual(rentangPeriode('semester', { hariIni: '2026-12-15', semester: SEM }), { dari: '2026-07-13', sampai: '2026-12-14' });
    assert.deepEqual(
      rentangPeriode('semester', { hariIni: '2026-12-15', semester: { mulai: '2026-07-13', selesai: '2026-12-10' } }),
      { dari: '2026-07-13', sampai: '2026-12-10' },
    );
  });

  it('semester belum mulai, hari pertama semester, atau tanpa semester: tidak ada rentang', () => {
    assert.equal(rentangPeriode('semester', { hariIni: '2026-07-01', semester: SEM }), null);
    assert.equal(rentangPeriode('semester', { hariIni: '2026-07-13', semester: SEM }), null);
    assert.equal(rentangPeriode('semester', { hariIni: '2026-12-15', semester: null }), null);
    assert.deepEqual(rentangPeriode('semester', { hariIni: '2026-07-14', semester: SEM }), { dari: '2026-07-13', sampai: '2026-07-13' });
  });

  it('kunci lain tidak punya rentang', () => {
    assert.equal(rentangPeriode('khusus', { hariIni: '2026-12-15' }), null);
    assert.equal(rentangPeriode('30', { hariIni: '2026-12-15' }), null);
  });
});

describe('semester dari /ringkasan', () => {
  it('membaca tanggal mulai dan selesai; ISO penuh dipotong ke tanggal', () => {
    assert.deepEqual(bacaSemester({ semester: 'ganjil', tanggal_mulai: '2026-07-13', tanggal_selesai: '2026-12-19' }), SEM);
    assert.deepEqual(bacaSemester({ tanggal_mulai: '2026-07-13T00:00:00.000Z', tanggal_selesai: '2026-12-19T00:00:00.000Z' }), SEM);
  });

  it('belum_diatur, tanggal kosong atau tidak sah, bukan objek: null', () => {
    assert.equal(bacaSemester({ status: 'belum_diatur', nilai: null }), null);
    assert.equal(bacaSemester({ tanggal_mulai: null, tanggal_selesai: '2026-12-19' }), null);
    assert.equal(bacaSemester({ tanggal_mulai: 'kemarin', tanggal_selesai: '2026-12-19' }), null);
    assert.equal(bacaSemester({ tanggal_mulai: '2026-12-19', tanggal_selesai: '2026-07-13' }), null);
    assert.equal(bacaSemester(null), null);
    assert.equal(bacaSemester('x'), null);
  });
});

describe('daftar pilihan periode', () => {
  const teks = (d) => d.map((o) => o.teks);
  it('urutan: Bulan berjalan, 3 bulan terakhir, Semester ini, Rentang khusus; tanpa "30 hari terakhir"', () => {
    assert.deepEqual(teks(daftarPeriode({ hariIni: '2026-12-15', semester: SEM })), ['Bulan berjalan', '3 bulan terakhir', 'Semester ini', 'Rentang khusus...']);
  });

  it('semester belum mulai atau belum diatur: pilihan Semester ini tidak ada', () => {
    assert.deepEqual(teks(daftarPeriode({ hariIni: '2026-07-01', semester: SEM })), ['Bulan berjalan', '3 bulan terakhir', 'Rentang khusus...']);
    assert.deepEqual(teks(daftarPeriode({ hariIni: '2026-12-15', semester: null })), ['Bulan berjalan', '3 bulan terakhir', 'Rentang khusus...']);
  });

  it('kunci tiap pilihan', () => {
    assert.deepEqual(daftarPeriode({ hariIni: '2026-12-15', semester: SEM }).map((o) => o.kunci), ['bulan', 'tiga-bulan', 'semester', 'khusus']);
  });
});

describe('semester lebih lebar dari batas rentang (K3 tinjauan)', () => {
  const HARI_INI = '2026-12-15';
  // sampai = kemarin = 2026-12-14; semester selesai di luar jangkauan sehingga rentang = mulai sampai kemarin.
  const semesterDenganHari = (hari) => ({ mulai: geserHari('2026-12-14', -(hari - 1)), selesai: '2027-06-30' });

  it('tepat 200 hari: opsi tampil dan rentang dikirim', () => {
    const semester = semesterDenganHari(200);
    assert.deepEqual(rentangPeriode('semester', { hariIni: HARI_INI, semester }), { dari: semester.mulai, sampai: '2026-12-14' });
    assert.ok(daftarPeriode({ hariIni: HARI_INI, semester }).some((o) => o.kunci === 'semester'));
  });

  it('201 dan 202 hari: tanpa rentang dan opsi "Semester ini" tidak tampil', () => {
    for (const hari of [201, 202, 228]) {
      const semester = semesterDenganHari(hari);
      assert.equal(rentangPeriode('semester', { hariIni: HARI_INI, semester }), null, `${hari} hari`);
      assert.deepEqual(daftarPeriode({ hariIni: HARI_INI, semester }).map((o) => o.kunci), ['bulan', 'tiga-bulan', 'khusus'], `${hari} hari`);
    }
  });

  it('batas dari /bantuan hanya boleh menurunkan, tidak melewati 200; tanpa data memakai 200', () => {
    assert.equal(maksHariPeriode(undefined), 200);
    assert.equal(maksHariPeriode({ data: { angka: {} } }), 200);
    assert.equal(maksHariPeriode({ data: { angka: { maks_hari_periode_peringkat: 'x' } } }), 200);
    assert.equal(maksHariPeriode({ data: { angka: { maks_hari_periode_peringkat: 150 } } }), 150);
    assert.equal(maksHariPeriode({ data: { angka: { maks_hari_periode_peringkat: 365 } } }), 200);
    const semester = semesterDenganHari(160);
    assert.ok(rentangPeriode('semester', { hariIni: HARI_INI, semester }));
    assert.equal(rentangPeriode('semester', { hariIni: HARI_INI, semester, maksHari: 150 }), null);
  });
});
