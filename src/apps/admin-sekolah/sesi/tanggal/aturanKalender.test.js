import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { HARI_KOLOM, geserBulanTanggal, mingguBulan, namaTanggal, tanggalDariTombol, tanggalLibur } from './aturanKalender.js';

describe('mingguBulan', () => {
  const rapat = (bulan) => mingguBulan(bulan).map((m) => m.map((t) => (t ? Number(t.slice(8)) : 0)));

  it('kolom Senin sampai Minggu, sel kosong di luar bulan', () => {
    assert.deepEqual(HARI_KOLOM.map((h) => h.pendek), ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']);
    // 1 Januari 2027 jatuh pada Jumat.
    const januari = rapat('2027-01');
    assert.deepEqual(januari[0], [0, 0, 0, 0, 1, 2, 3]);
    assert.deepEqual(januari.at(-1), [25, 26, 27, 28, 29, 30, 31]);
    assert.equal(januari.length, 5);
    assert.ok(januari.every((m) => m.length === 7));
  });

  it('empat, enam baris, dan tahun kabisat', () => {
    assert.equal(rapat('2027-02').length, 4);
    assert.equal(rapat('2027-08').length, 6);
    assert.equal(mingguBulan('2028-02').flat().filter(Boolean).at(-1), '2028-02-29');
  });
});

describe('geserBulanTanggal', () => {
  it('mempertahankan tanggal, dibatasi akhir bulan, lintas tahun tanpa batas', () => {
    assert.equal(geserBulanTanggal('2027-01-25', 1), '2027-02-25');
    assert.equal(geserBulanTanggal('2027-01-31', 1), '2027-02-28');
    assert.equal(geserBulanTanggal('2027-01-15', -1), '2026-12-15');
    assert.equal(geserBulanTanggal('2027-01-15', 24), '2029-01-15');
  });
});

describe('tanggalDariTombol', () => {
  // Rabu, 27 Januari 2027.
  const dari = (key, shiftKey = false) => tanggalDariTombol('2027-01-27', { key, shiftKey });

  it('panah, awal dan akhir pekan, ganti bulan dan tahun', () => {
    assert.equal(dari('ArrowLeft'), '2027-01-26');
    assert.equal(dari('ArrowRight'), '2027-01-28');
    assert.equal(dari('ArrowUp'), '2027-01-20');
    assert.equal(dari('ArrowDown'), '2027-02-03');
    assert.equal(dari('Home'), '2027-01-25');
    assert.equal(dari('End'), '2027-01-31');
    assert.equal(dari('PageUp'), '2026-12-27');
    assert.equal(dari('PageDown'), '2027-02-27');
    assert.equal(dari('PageUp', true), '2026-01-27');
    assert.equal(dari('PageDown', true), '2028-01-27');
  });

  it('tombol lain dibiarkan (Enter dan Esc punya perilaku bawaan)', () => {
    for (const key of ['Enter', ' ', 'Escape', 'Tab', 'a']) assert.equal(dari(key), null, key);
    assert.equal(tanggalDariTombol('2027-01-27', { key: 'ArrowLeft', metaKey: true }), null);
    assert.equal(tanggalDariTombol('2027-01-27', { key: 'ArrowLeft', altKey: true }), null);
    assert.equal(tanggalDariTombol('2027-01-27', { key: 'Home', ctrlKey: true }), null);
  });
});

describe('tanggalLibur', () => {
  it('hanya hari bersifat libur menurut server; akhir pekan tidak dianggap libur', () => {
    const libur = tanggalLibur([
      { tanggal: '2027-01-01', sifat: 'LIBUR', sumber: 'LIBUR_NASIONAL' },
      { tanggal: '2027-01-08', sifat: 'LIBUR', sumber: 'POLA_MINGGUAN' },
      // Sabtu yang tetap masuk.
      { tanggal: '2027-01-02', sifat: 'MASUK_KBM', sumber: 'BAWAAN' },
      { tanggal: '2027-01-04', sifat: 'PULANG_CEPAT', sumber: 'AGENDA' },
      // Di luar semester bukan libur.
      { tanggal: '2027-01-05', sifat: 'LIBUR', sumber: 'SEMESTER' },
      null,
    ]);
    assert.deepEqual([...libur], ['2027-01-01', '2027-01-08']);
    assert.equal(tanggalLibur(undefined).size, 0);
  });
});

describe('namaTanggal', () => {
  it('tanggal lengkap, lalu libur dan hari ini', () => {
    assert.equal(namaTanggal('2027-01-25'), 'Senin, 25 Januari 2027');
    assert.equal(namaTanggal('2027-01-01', { libur: true, hariIni: true }), 'Jumat, 1 Januari 2027, hari libur, hari ini');
  });
});
