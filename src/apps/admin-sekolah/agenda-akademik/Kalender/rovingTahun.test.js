import test from 'node:test';
import assert from 'node:assert/strict';
import { KUNCI_GERAK, pindahTanggal, tanggalAktif } from './rovingTahun.js';
import { kisiTahun } from './susunTahun.js';

const hariBulan = (tahun, nomor) => kisiTahun(tahun)[nomor - 1].hari;
const JAN = hariBulan(2027, 1);
const FEB_2027 = hariBulan(2027, 2);
const FEB_2028 = hariBulan(2028, 2);

test('tanggal aktif bawaan: hari ini bila di kartu itu, selain itu tanggal 1', () => {
  assert.equal(tanggalAktif(JAN, '2027-01-14'), '2027-01-14');
  assert.equal(tanggalAktif(JAN, '2027-02-14'), '2027-01-01');
  assert.equal(tanggalAktif(JAN, '2026-01-14'), '2027-01-01');
  assert.equal(tanggalAktif(FEB_2028, '2028-02-29'), '2028-02-29');
});

test('pilihan pemakai di kartu itu mengalahkan hari ini; pilihan dari bulan lain atau tahun lain diabaikan', () => {
  assert.equal(tanggalAktif(JAN, '2027-01-14', '2027-01-20'), '2027-01-20');
  assert.equal(tanggalAktif(JAN, '2027-01-14', '2027-02-03'), '2027-01-14');
  assert.equal(tanggalAktif(JAN, '2027-02-14', '2026-01-03'), '2027-01-01');
  assert.equal(tanggalAktif(JAN, '2027-02-14', null), '2027-01-01');
});

test('panah kiri dan kanan bergerak satu hari', () => {
  assert.equal(pindahTanggal(JAN, '2027-01-10', 'ArrowRight'), '2027-01-11');
  assert.equal(pindahTanggal(JAN, '2027-01-10', 'ArrowLeft'), '2027-01-09');
});

test('panah atas dan bawah bergerak tujuh hari (satu pekan)', () => {
  assert.equal(pindahTanggal(JAN, '2027-01-10', 'ArrowDown'), '2027-01-17');
  assert.equal(pindahTanggal(JAN, '2027-01-10', 'ArrowUp'), '2027-01-03');
});

test('Home dan End ke awal dan akhir bulan', () => {
  assert.equal(pindahTanggal(JAN, '2027-01-10', 'Home'), '2027-01-01');
  assert.equal(pindahTanggal(JAN, '2027-01-10', 'End'), '2027-01-31');
  assert.equal(pindahTanggal(FEB_2027, '2027-02-10', 'End'), '2027-02-28');
  assert.equal(pindahTanggal(FEB_2028, '2028-02-10', 'End'), '2028-02-29');
});

test('tepi bulan berhenti, tidak melompat ke bulan atau kartu lain', () => {
  assert.equal(pindahTanggal(JAN, '2027-01-01', 'ArrowLeft'), '2027-01-01');
  assert.equal(pindahTanggal(JAN, '2027-01-31', 'ArrowRight'), '2027-01-31');
  assert.equal(pindahTanggal(JAN, '2027-01-03', 'ArrowUp'), '2027-01-03');
  assert.equal(pindahTanggal(JAN, '2027-01-25', 'ArrowDown'), '2027-01-25');
  assert.equal(pindahTanggal(JAN, '2027-01-24', 'ArrowDown'), '2027-01-31');
});

test('Februari kabisat: 29 hari terjangkau, Februari biasa berhenti di 28', () => {
  assert.equal(FEB_2028.length, 29);
  assert.equal(FEB_2027.length, 28);
  assert.equal(pindahTanggal(FEB_2028, '2028-02-28', 'ArrowRight'), '2028-02-29');
  assert.equal(pindahTanggal(FEB_2028, '2028-02-29', 'ArrowRight'), '2028-02-29');
  assert.equal(pindahTanggal(FEB_2028, '2028-02-22', 'ArrowDown'), '2028-02-29');
  assert.equal(pindahTanggal(FEB_2028, '2028-02-23', 'ArrowDown'), '2028-02-23');
  assert.equal(pindahTanggal(FEB_2027, '2027-02-28', 'ArrowRight'), '2027-02-28');
  assert.equal(pindahTanggal(FEB_2027, '2027-02-21', 'ArrowDown'), '2027-02-28');
  assert.equal(pindahTanggal(FEB_2027, '2027-02-22', 'ArrowDown'), '2027-02-22');
});

test('tombol lain (Tab, Enter, Spasi, PageDown, huruf) tidak digerakkan: null agar dibiarkan bekerja', () => {
  for (const kunci of ['Tab', 'Enter', ' ', 'PageDown', 'PageUp', 'a', 'Escape', undefined]) {
    assert.equal(pindahTanggal(JAN, '2027-01-10', kunci), null, String(kunci));
  }
  assert.deepEqual([...KUNCI_GERAK].sort(), ['ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'End', 'Home']);
});

test('tanggal aktif di luar kartu jatuh ke tanggal 1 (tidak pernah memindahkan ke kartu lain)', () => {
  assert.equal(pindahTanggal(JAN, '2027-02-10', 'ArrowRight'), '2027-01-01');
});

test('gerak berurutan menyisir seluruh bulan tanpa keluar', () => {
  let tanggal = JAN[0];
  const kunjungan = [tanggal];
  for (let i = 0; i < 40; i += 1) {
    tanggal = pindahTanggal(JAN, tanggal, 'ArrowRight');
    kunjungan.push(tanggal);
  }
  assert.deepEqual([...new Set(kunjungan)], JAN);
});
