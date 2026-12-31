// Pembentukan data ringkasan "Isi Data Anak": status per bagian dan daftar jawaban tersimpan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatWaktu, jawabanBagian, statusTampil } from './dataAnak.js';

describe('statusTampil', () => {
  it('mengikuti status server; isian yang tidak lolos tetap dibedakan dari yang belum diisi', () => {
    const status = { ekonomi: 'lengkap', geografis: 'kosong', kesehatan: 'kosong' };
    const data = { ekonomi: {}, geografis: { desa: 'Sukamaju' }, kesehatan: null };
    assert.deepEqual(['ekonomi', 'geografis', 'kesehatan'].map((k) => statusTampil(status, data, k)), ['ok', 'usang', 'kosong']);
    assert.equal(statusTampil(undefined, undefined, 'ekonomi'), 'kosong');
  });
});

const baris = (kode, v) => jawabanBagian(kode, v).map((j) => [j.label, j.nilai, j.kurang]);

describe('jawabanBagian', () => {
  it('ekonomi lengkap: kode pilihan ditampilkan sebagai labelnya', () => {
    assert.deepEqual(baris('ekonomi', { penghasilan_rentang: '1_3', bantuan: ['KIP', 'PKH'], tanggungan: 3, pekerjaan_ayah: 'Sopir', pekerjaan_ibu: 'Guru' }), [
      ['Penghasilan keluarga per bulan', 'Rp1 juta – Rp3 juta', false],
      ['Jumlah tanggungan', '3 orang', false],
      ['Bantuan pemerintah', 'KIP, PKH', false],
      ['Pekerjaan ayah', 'Sopir', false],
      ['Pekerjaan ibu', 'Guru', false],
    ]);
  });

  it('isian lama: jawaban wajib yang kosong ditandai, yang boleh kosong tidak', () => {
    assert.deepEqual(baris('ekonomi', { penghasilan_rentang: '1_3', bantuan: [], tanggungan: 3, pekerjaan_ayah: 'Sopir', pekerjaan_ibu: '' }).slice(2), [
      ['Bantuan pemerintah', 'Tidak ada', false],
      ['Pekerjaan ayah', 'Sopir', false],
      ['Pekerjaan ibu', 'Belum dijawab', true],
    ]);
  });

  it('jarak memakai koma; nilai di luar aturan server ditandai', () => {
    assert.deepEqual(baris('geografis', { kecamatan: 'Natar', desa: 'Hajimena', jarak_km: 2.5, waktu_tempuh_menit: 999 }).slice(2), [
      ['Jarak rumah ke sekolah', '2,5 km', false],
      ['Lama perjalanan', '999 menit', true],
    ]);
  });

  it('kesehatan: kondisi hanya untuk yang tidak sehat; alergi kosong bukan kekurangan', () => {
    assert.deepEqual(baris('kesehatan', { status: 'sehat', kondisi: [], golongan_darah: 'tidak_tahu', alergi: null }), [
      ['Kondisi kesehatan anak', 'Sehat', false],
      ['Golongan darah', 'Tidak tahu', false],
      ['Alergi', 'Tidak ada', false],
    ]);
    assert.deepEqual(baris('kesehatan', { status: 'khusus', kondisi: ['Asma'], golongan_darah: 'O', alergi: 'udang' })[1], ['Yang perlu diperhatikan', 'Asma', false]);
  });

  it('kendaraan: SIM hanya untuk yang naik motor, false bukan "belum dijawab"', () => {
    assert.deepEqual(baris('kendaraan', { moda: 'motor', punya_sim: false }), [['Cara anak berangkat', 'Naik motor sendiri', false], ['SIM', 'Belum', false]]);
    assert.equal(baris('kendaraan', { moda: 'motor', punya_sim: null })[1][2], true);
    assert.equal(baris('kendaraan', { moda: 'ojek', punya_sim: null }).length, 1);
  });

  it('belum diisi atau bagian tidak dikenal = daftar kosong', () => {
    assert.deepEqual(jawabanBagian('ekonomi', null), []);
    assert.deepEqual(jawabanBagian('lain', {}), []);
  });
});

describe('formatWaktu', () => {
  it('memakai zona sekolah; tanggal tidak sah = null', () => {
    assert.match(formatWaktu('2026-12-17T23:30:00.000Z', 'Asia/Jakarta'), /18 Des 2026/);
    assert.equal(formatWaktu(null, 'Asia/Jakarta'), null);
    assert.equal(formatWaktu('bukan tanggal', 'Asia/Jakarta'), null);
  });
});
