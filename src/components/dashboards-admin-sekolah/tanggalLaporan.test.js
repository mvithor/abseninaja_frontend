// Tanggal bawaan dialog unduh laporan harus tanggal lokal. Zona waktu dipaksa Asia/Jakarta sebelum Date
// apa pun dipakai (node --test menjalankan tiap berkas di proses sendiri, jadi tidak bocor ke berkas lain).
process.env.TZ = 'Asia/Jakarta';

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { today, awalBulanIni } from './tanggalLaporan.js';

// Implementasi lama yang memuat cacat UTC, dipakai sebagai kontrol positif.
const todayLama = (d) => d.toISOString().slice(0, 10);
const awalBulanIniLama = (d) => new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);

describe('tanggal bawaan dialog unduh laporan di WIB', () => {
  it('zona waktu uji benar-benar WIB (UTC+7)', () => {
    assert.equal(new Date(2026, 3, 15, 12, 0).getTimezoneOffset(), -420);
  });

  it('dini hari 00:30: today() tetap tanggal lokal', () => {
    assert.equal(today(new Date(2026, 3, 15, 0, 30)), '2026-04-15');
  });

  it('siang 14:00: today() tetap tanggal lokal', () => {
    assert.equal(today(new Date(2026, 3, 15, 14, 0)), '2026-04-15');
  });

  it('awalBulanIni() selalu tanggal 1 bulan berjalan, dini hari maupun siang', () => {
    assert.equal(awalBulanIni(new Date(2026, 3, 15, 0, 30)), '2026-04-01');
    assert.equal(awalBulanIni(new Date(2026, 3, 15, 14, 0)), '2026-04-01');
  });

  it('batas bulan dan tahun: 1 Januari 00:30 dan 31 Desember 23:59', () => {
    assert.equal(today(new Date(2027, 0, 1, 0, 30)), '2027-01-01');
    assert.equal(awalBulanIni(new Date(2027, 0, 1, 0, 30)), '2027-01-01');
    assert.equal(today(new Date(2026, 11, 31, 23, 59)), '2026-12-31');
    assert.equal(awalBulanIni(new Date(2026, 11, 31, 23, 59)), '2026-12-01');
  });

  it('tanpa argumen memakai waktu sekarang dan berbentuk YYYY-MM-DD', () => {
    assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
    assert.match(awalBulanIni(), /^\d{4}-\d{2}-01$/);
  });

  it('kontrol positif: implementasi lama toISOString salah di zona waktu yang sama', () => {
    assert.equal(todayLama(new Date(2026, 3, 15, 0, 30)), '2026-04-14');
    assert.equal(awalBulanIniLama(new Date(2026, 3, 15, 14, 0)), '2026-03-31');
  });

  it('dialog memakai tanggalLaporan dan tidak lagi memakai toISOString', () => {
    const sumber = (nama) => readFileSync(fileURLToPath(new URL(nama, import.meta.url)), 'utf8');
    const dialog = sumber('./ExportLaporanKehadiranDialog.jsx');
    assert.match(dialog, /import \{ today, awalBulanIni \} from '\.\/tanggalLaporan'/);
    assert.doesNotMatch(dialog, /toISOString/);
    assert.doesNotMatch(sumber('./tanggalLaporan.js'), /toISOString\(/);
  });
});
