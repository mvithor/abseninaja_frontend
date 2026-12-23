import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JAM_AKHIR,
  JAM_AWAL,
  TINGGI_JAM,
  awalMinggu,
  geserPeriode,
  hariTampilan,
  keMenit,
  keYMD,
  labelPeriode,
  lajurSesi,
  posisiSesi,
  rentangTampilan,
  sudahLewat,
} from './kalenderBkUtil.js';

// 15 Desember 2026 jatuh pada hari Selasa; minggunya Senin 14 sampai Minggu 20 Desember.
const SELASA = new Date(2026, 11, 15, 12);

test('minggu dimulai hari Senin', () => {
  assert.equal(keYMD(awalMinggu(SELASA)), '2026-12-14');
  assert.equal(keYMD(awalMinggu(new Date(2026, 11, 14, 12))), '2026-12-14');
  // Minggu 20 Desember masih masuk minggu yang sama.
  assert.equal(keYMD(awalMinggu(new Date(2026, 11, 20, 12))), '2026-12-14');
});

test('hari tampilan: 1 untuk hari, 7 untuk minggu, 42 untuk bulan', () => {
  assert.equal(hariTampilan(SELASA, 'hari').length, 1);
  assert.equal(hariTampilan(SELASA, 'minggu').length, 7);
  assert.equal(hariTampilan(SELASA, 'bulan').length, 42);
  assert.equal(keYMD(hariTampilan(SELASA, 'minggu')[0]), '2026-12-14');
  assert.equal(keYMD(hariTampilan(SELASA, 'minggu')[6]), '2026-12-20');
});

test('rentang yang diambil dari server mengikuti tampilan', () => {
  assert.deepEqual(rentangTampilan(SELASA, 'minggu'), ['2026-12-14', '2026-12-20']);
  assert.deepEqual(rentangTampilan(SELASA, 'hari'), ['2026-12-15', '2026-12-15']);
  assert.deepEqual(rentangTampilan(SELASA, 'agenda'), ['2026-12-15', '2027-01-14']);
  // Tampilan bulan melebar ke minggu penuh supaya tanggal di luar bulan ikut terisi.
  assert.deepEqual(rentangTampilan(SELASA, 'bulan'), ['2026-11-30', '2027-01-10']);
});

test('label periode memakai bahasa Indonesia dan menghemat nama bulan yang sama', () => {
  assert.equal(labelPeriode(SELASA, 'minggu'), '14 – 20 Des 2026');
  assert.equal(labelPeriode(SELASA, 'bulan'), 'Desember 2026');
  assert.equal(labelPeriode(SELASA, 'hari'), 'Sel, 15 Des 2026');
  // Minggu yang melintasi bulan menampilkan kedua nama bulan.
  assert.equal(labelPeriode(new Date(2026, 11, 29, 12), 'minggu'), '28 Des – 3 Jan 2027');
});

test('navigasi periode sesuai tampilan', () => {
  assert.equal(keYMD(geserPeriode(SELASA, 'minggu', 1)), '2026-12-22');
  assert.equal(keYMD(geserPeriode(SELASA, 'minggu', -1)), '2026-12-08');
  assert.equal(keYMD(geserPeriode(SELASA, 'hari', 1)), '2026-12-16');
  assert.equal(keYMD(geserPeriode(SELASA, 'bulan', 1)), '2027-01-01');
  assert.equal(keYMD(geserPeriode(SELASA, 'bulan', -1)), '2026-11-01');
});

test('posisi sesi dihitung dari jam awal grid', () => {
  assert.deepEqual(posisiSesi('07:00', '08:00'), { atas: 0, tinggi: TINGGI_JAM });
  assert.deepEqual(posisiSesi('09:00', '09:45'), { atas: 2 * TINGGI_JAM, tinggi: 0.75 * TINGGI_JAM });
  // Sesi sangat pendek tetap bisa dibaca.
  assert.equal(posisiSesi('09:00', '09:05').tinggi, 22);
  // Sesi di luar jam tampilan tidak digambar.
  assert.equal(posisiSesi('05:00', '06:00'), null);
  assert.equal(posisiSesi('19:00', '20:00'), null);
  assert.equal(posisiSesi(null, '09:00'), null);
});

test('sesi yang melewati batas bawah dipotong di jam akhir', () => {
  const p = posisiSesi(`${JAM_AKHIR - 1}:00`, '23:00');
  assert.equal(p.atas, (JAM_AKHIR - 1 - JAM_AWAL) * TINGGI_JAM);
  assert.equal(p.tinggi, TINGGI_JAM);
});

test('keMenit membaca jam dinding', () => {
  assert.equal(keMenit('07:30'), 450);
  assert.equal(keMenit('7:05'), 425);
  assert.equal(keMenit('abc'), null);
});

test('sesi terlambat: masih terjadwal dan waktunya sudah lewat', () => {
  const sesi = (tanggal, jam_selesai, kode = 'terjadwal') => ({
    tanggal,
    jam_mulai: '10:00',
    jam_selesai,
    status: { kode },
  });
  // Kemarin, masih terjadwal.
  assert.equal(sudahLewat(sesi('2026-12-14', '10:45'), '2026-12-15', 600), true);
  // Hari ini, sudah lewat jamnya.
  assert.equal(sudahLewat(sesi('2026-12-15', '10:45'), '2026-12-15', 700), true);
  // Hari ini, belum lewat jamnya.
  assert.equal(sudahLewat(sesi('2026-12-15', '10:45'), '2026-12-15', 600), false);
  // Besok.
  assert.equal(sudahLewat(sesi('2026-12-16', '10:45'), '2026-12-15', 600), false);
  // Sudah selesai atau dibatalkan tidak dihitung terlambat.
  assert.equal(sudahLewat(sesi('2026-12-14', '10:45', 'selesai'), '2026-12-15', 600), false);
  assert.equal(sudahLewat(sesi('2026-12-14', '10:45', 'dibatalkan'), '2026-12-15', 600), false);
});

test('lajur sesi: jam sama atau tumpang tindih sebagian dibagi lajur, sesi berurutan tidak', () => {
  const s = (id, jam_mulai, jam_selesai) => ({ id, jam_mulai, jam_selesai });
  const lajur = (daftar) => daftar.map((j) => Object.values(lajurSesi(daftar).get(j.id)).join('/'));
  assert.deepEqual(lajur([s(1, '09:00', '09:45'), s(2, '09:00', '09:45')]), ['0/2', '1/2']);
  assert.deepEqual(lajur([s(1, '09:00', '09:45'), s(2, '09:30', '10:15')]), ['0/2', '1/2']);
  assert.deepEqual(lajur([s(1, '09:00', '09:10'), s(2, '09:10', '09:55'), s(3, '09:55', '10:40')]), ['0/2', '1/2', '0/1'], 'kotak minimum 22px ikut dihitung');
  assert.deepEqual(lajur([s(1, '09:00', '09:45'), s(2, '09:45', '10:30')]), ['0/1', '0/1']);
  // Lajur yang sudah kosong dipakai lagi; satu rangkaian berbagi jumlah lajur yang sama.
  assert.deepEqual(lajur([s(1, '09:00', '11:00'), s(2, '09:00', '09:45'), s(3, '10:00', '10:45')]), ['0/2', '1/2', '1/2']);
  assert.equal(lajurSesi([s(1, '19:00', '20:00')]).size, 0);
});
