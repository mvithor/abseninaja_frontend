import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JAM_AKHIR,
  JAM_AWAL,
  TINGGI_JAM,
  TINGGI_SESI_MIN,
  deretHari,
  fokusTanggal,
  gantiTampilan,
  jamTitik,
  jangkarPeriode,
  keMenit,
  labelSesi,
  lajurSesi,
  namaRingkas,
  periodeDari,
  petakRentang,
  pilihRentang,
  posisiSesi,
  sudahLewat,
} from './kalenderBkUtil.js';

// 15 Desember 2026 jatuh pada hari Selasa; minggunya Senin 14 sampai Minggu 20 Desember.
const SELASA = '2026-12-15';
const PEKAN = { dari: '2026-12-14', sampai: '2026-12-20', tampilan: 'minggu' };

test('rentang bawaan tiap tampilan: satu hari, Senin sampai Minggu, atau satu bulan', () => {
  assert.deepEqual(periodeDari('hari', SELASA), { dari: SELASA, sampai: SELASA, tampilan: 'hari' });
  assert.deepEqual(periodeDari('minggu', SELASA), PEKAN);
  // Minggu 20 Desember masih masuk pekan yang sama.
  assert.deepEqual(periodeDari('minggu', '2026-12-20'), PEKAN);
  assert.deepEqual(periodeDari('bulan', SELASA), { dari: '2026-12-01', sampai: '2026-12-31', tampilan: 'bulan' });
  assert.deepEqual(deretHari('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
});

test('petak bulan memuat pekan penuh yang menutup rentang', () => {
  const petak = petakRentang('2026-12-01', '2026-12-31');
  assert.equal(petak[0], '2026-11-30');
  assert.equal(petak.at(-1), '2027-01-03');
  assert.equal(petak.length, 35);
});

test('pindah tampilan memakai hari ini bila ada di rentang, selain itu awal rentang', () => {
  assert.equal(jangkarPeriode(PEKAN, SELASA), SELASA);
  assert.equal(jangkarPeriode(PEKAN, '2027-01-05'), '2026-12-14');
  assert.deepEqual(gantiTampilan(PEKAN, 'hari', SELASA), { dari: SELASA, sampai: SELASA, tampilan: 'hari' });
  assert.deepEqual(gantiTampilan(PEKAN, 'bulan', SELASA), { dari: '2026-12-01', sampai: '2026-12-31', tampilan: 'bulan' });
  // Agenda mempertahankan rentang, kecuali rentang satu hari yang dilebarkan menjadi sepekan.
  assert.deepEqual(gantiTampilan(PEKAN, 'agenda', SELASA), { ...PEKAN, tampilan: 'agenda' });
  assert.deepEqual(gantiTampilan(periodeDari('hari', SELASA), 'agenda', SELASA), { ...PEKAN, tampilan: 'agenda' });
});

test('rentang dari pemilih menentukan tampilan menurut panjangnya', () => {
  assert.equal(pilihRentang(PEKAN, SELASA, SELASA).tampilan, 'hari');
  assert.equal(pilihRentang(PEKAN, '2026-12-14', '2026-12-20').tampilan, 'minggu');
  assert.equal(pilihRentang(PEKAN, '2026-12-14', '2026-12-21').tampilan, 'bulan');
  assert.deepEqual(pilihRentang({ ...PEKAN, tampilan: 'agenda' }, SELASA, SELASA), { dari: SELASA, sampai: SELASA, tampilan: 'agenda' });
});

test('sesudah menyimpan, rentang hanya dipindah bila tanggalnya di luar tampilan', () => {
  assert.equal(fokusTanggal(PEKAN, '2026-12-18'), PEKAN);
  assert.deepEqual(fokusTanggal(PEKAN, '2027-01-05'), { dari: '2027-01-04', sampai: '2027-01-10', tampilan: 'minggu' });
  assert.deepEqual(fokusTanggal(periodeDari('hari', SELASA), '2026-12-18'), { dari: '2026-12-18', sampai: '2026-12-18', tampilan: 'hari' });
  assert.deepEqual(
    fokusTanggal({ ...PEKAN, tampilan: 'agenda' }, '2027-01-05'),
    { dari: '2027-01-04', sampai: '2027-01-10', tampilan: 'agenda' },
  );
});

test('posisi sesi dihitung dari jam awal grid', () => {
  assert.deepEqual(posisiSesi('07:00', '08:00'), { atas: 0, tinggi: TINGGI_JAM });
  assert.deepEqual(posisiSesi('09:00', '09:45'), { atas: 2 * TINGGI_JAM, tinggi: 0.75 * TINGGI_JAM });
  // Sesi sangat pendek tetap bisa dibaca.
  assert.equal(posisiSesi('09:00', '09:05').tinggi, TINGGI_SESI_MIN);
  assert.equal(TINGGI_SESI_MIN, 30);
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

test('keMenit membaca jam dinding, jamTitik menulisnya', () => {
  assert.equal(keMenit('07:30'), 450);
  assert.equal(keMenit('7:05'), 425);
  assert.equal(keMenit('abc'), null);
  assert.equal(jamTitik('09:00'), '09.00');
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

test('nama sesi: ringkas di kotak, lengkap untuk pembaca layar', () => {
  const jadwal = {
    tanggal: '2026-12-10', jam_mulai: '09:00', jam_selesai: '09:45', status: { kode: 'terjadwal', label: 'Terjadwal' },
    siswa: [{ nama: 'Ani' }, { nama: 'Budi' }],
  };
  assert.equal(namaRingkas(jadwal), 'Ani +1');
  assert.equal(labelSesi(jadwal, false), 'Ani, Budi, 10 Des 2026 09.00 sampai 09.45, Terjadwal');
  assert.equal(labelSesi(jadwal, true), 'Ani, Budi, 10 Des 2026 09.00 sampai 09.45, Terjadwal, belum diberi hasil');
});

test('lajur sesi: jam sama atau tumpang tindih sebagian dibagi lajur, sesi berurutan tidak', () => {
  const s = (id, jam_mulai, jam_selesai) => ({ id, jam_mulai, jam_selesai });
  const lajur = (daftar) => daftar.map((j) => Object.values(lajurSesi(daftar).get(j.id)).join('/'));
  assert.deepEqual(lajur([s(1, '09:00', '09:45'), s(2, '09:00', '09:45')]), ['0/2', '1/2']);
  assert.deepEqual(lajur([s(1, '09:00', '09:45'), s(2, '09:30', '10:15')]), ['0/2', '1/2']);
  assert.deepEqual(lajur([s(1, '09:00', '09:10'), s(2, '09:10', '09:55'), s(3, '09:55', '10:40')]), ['0/2', '1/2', '0/1'], 'kotak minimum 30px ikut dihitung');
  assert.deepEqual(lajur([s(1, '09:00', '09:45'), s(2, '09:45', '10:30')]), ['0/1', '0/1']);
  // Lajur yang sudah kosong dipakai lagi; satu rangkaian berbagi jumlah lajur yang sama.
  assert.deepEqual(lajur([s(1, '09:00', '11:00'), s(2, '09:00', '09:45'), s(3, '10:00', '10:45')]), ['0/2', '1/2', '1/2']);
  assert.equal(lajurSesi([s(1, '19:00', '20:00')]).size, 0);
});
