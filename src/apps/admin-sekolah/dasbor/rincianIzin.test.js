// Teks dialog rincian izin: tanggal berjumlah hari, waktu ajuan, dan catatan akibat persetujuan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { catatanSetuju, rentangIzin, teksTanggalIzin, teksWaktuAjuan } from './sumber/rincianIzin.js';

describe('tanggal izin', () => {
  it('satu hari dan rentang memakai jumlah hari; dua bentuk tanggal dikenali', () => {
    assert.equal(teksTanggalIzin({ tanggal_izin: '25-01-2027' }), '25 Jan 2027 (1 hari)');
    assert.equal(teksTanggalIzin({ tanggal_izin: '25-01-2027 s/d 26-01-2027' }), '25 sampai 26 Jan 2027 (2 hari)');
    assert.equal(teksTanggalIzin({ tanggal_izin: '2027-01-31 - 2027-02-01' }), '31 Jan sampai 1 Feb 2027 (2 hari)');
    assert.equal(teksTanggalIzin({ tanggal_mulai: '2026-12-31', tanggal_selesai: '2027-01-01' }), '31 Des 2026 sampai 1 Jan 2027 (2 hari)');
  });

  it('bentuk lain tidak ditebak: ditampilkan apa adanya', () => {
    for (const teks of ['hari ini', '25-01-2027, 27-01-2027', '26-01-2027 s/d 25-01-2027', '31-02-2027']) {
      assert.equal(rentangIzin({ tanggal_izin: teks }), null, teks);
      assert.equal(teksTanggalIzin({ tanggal_izin: teks }), teks);
    }
  });
});

describe('waktu ajuan', () => {
  it('diajukan_at menurut zona sekolah; server lama hanya tanggal; tanpa data kosong', () => {
    assert.equal(teksWaktuAjuan({ diajukan_at: '2027-01-25T02:30:00Z' }, 'Asia/Jakarta'), 'Senin, 25 Jan 2027, 09.30');
    assert.equal(teksWaktuAjuan({ diajukan_at: '2027-01-25T02:30:00Z' }, 'Asia/Jayapura'), 'Senin, 25 Jan 2027, 11.30');
    assert.equal(teksWaktuAjuan({ diajukan: '25-01-2027' }, 'Asia/Jakarta'), 'Senin, 25 Jan 2027');
    assert.equal(teksWaktuAjuan({ createdAt: 'kemarin' }, 'Asia/Jakarta'), 'kemarin');
    assert.equal(teksWaktuAjuan({}, 'Asia/Jakarta'), '');
  });
});

describe('catatan persetujuan', () => {
  const dasar = { jenis: 'murid', nama: 'Bunga', jenisIzin: 'Izin', hariIni: '2027-01-25', rincian: { status: 'Menunggu', tanggal_izin: '25-01-2027' } };

  it('menyebut hari ini hanya bila izinnya memang mencakup hari ini', () => {
    assert.equal(catatanSetuju(dasar), 'Izin berlaku hari ini. Bila disetujui, Bunga tercatat Izin pada absensi hari ini.');
    assert.equal(
      catatanSetuju({ ...dasar, jenisIzin: 'Sakit', rincian: { tanggal_izin: '25-01-2027 s/d 26-01-2027' } }),
      'Izin berlaku hari ini. Bila disetujui, Bunga tercatat Sakit pada absensi hari ini dan besok.',
    );
    assert.equal(catatanSetuju({ ...dasar, rincian: { tanggal_izin: '28-01-2027' } }), 'Bila disetujui, Bunga tercatat Izin pada absensi 28 Jan 2027.');
    assert.equal(catatanSetuju({ ...dasar, rincian: {} }), 'Bila disetujui, Bunga tercatat Izin pada absensi sesuai tanggal izin.');
  });

  it('tanpa janji untuk pegawai atau izin yang sudah diputuskan', () => {
    assert.equal(catatanSetuju({ ...dasar, jenis: 'pegawai' }), '');
    assert.equal(catatanSetuju({ ...dasar, rincian: { status: 'Disetujui' } }), '');
  });
});
