import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  belumBerketerangan, bentrokIzin, geserBulanIso, hariKerjaBerikut, izinBulan, izinPadaTanggal, jumlahHari,
  rentangPendek, ringkasRekap, selBulan, tanggalTanpaKeterangan, tanggalUntukBulan,
} from './dataKalender.js';

const izin = (tambah) => ({ id: 'z', jenis: 'Izin', mulai: '2026-12-10', selesai: '2026-12-11', status: 'Disetujui', ...tambah });

describe('tanggal pengajuan', () => {
  it('rentang pendek dan banyak hari memakai tanggal murni', () => {
    assert.equal(rentangPendek('2026-12-22', '2026-12-22'), 'Sel, 22 Des');
    assert.equal(rentangPendek('2026-08-18', '2026-08-19'), '18–19 Agu');
    assert.equal(rentangPendek('2026-11-30', '2026-12-02'), '30 Nov – 2 Des');
    assert.equal(jumlahHari('2026-11-30', '2026-12-02'), 3);
    assert.equal(jumlahHari('2026-12-02', '2026-12-01'), 0);
  });

  it('pilihan cepat melompati Sabtu dan Minggu', () => {
    assert.equal(hariKerjaBerikut('2026-12-18'), '2026-12-21');
    assert.equal(hariKerjaBerikut('2026-12-22'), '2026-12-23');
  });

  it('bulan bisa melewati tahun, dan memilih hari ini di bulan berjalan', () => {
    assert.equal(geserBulanIso('2026-12', 1), '2027-01');
    assert.equal(geserBulanIso('2027-01', -1), '2026-12');
    assert.equal(tanggalUntukBulan('2026-12', '2026-12-23'), '2026-12-23');
    assert.equal(tanggalUntukBulan('2026-08', '2026-12-23'), '2026-08-03');
  });
});

describe('kalender', () => {
  const daftar = [izin({ id: 'a' }), izin({ id: 'b', jenis: 'Sakit', mulai: '2026-12-14', selesai: '2026-12-14', status: 'Menunggu' })];

  it('mewarnai tiap hari pada rentang pengajuan dan menghitungnya', () => {
    const { kosongAwal, sel, jumlah } = selBulan({ bulan: '2026-12', daftar, tk: ['2026-12-15', '2026-12-10'], hariIni: '2026-12-15' });
    assert.equal(kosongAwal, 1);
    assert.equal(sel.length, 31);
    assert.deepEqual([sel[9].jenis, sel[10].jenis, sel[13].jenis, sel[14].jenis], ['izin', 'izin', 'tunggu', 'tk']);
    assert.deepEqual(jumlah, { izin: 2, sakit: 0, tunggu: 1, tolak: 0, tk: 1 });
    assert.equal(sel[14].hariIni, true);
  });

  it('pengajuan yang tidak ditolak didahulukan, dan penolakan tidak dianggap bentrok', () => {
    const ditolak = izin({ id: 't', status: 'Ditolak' });
    assert.equal(izinPadaTanggal([ditolak, daftar[0]], '2026-12-10').id, 'a');
    assert.equal(izinPadaTanggal([ditolak], '2026-12-10').id, 't');
    assert.equal(bentrokIzin([ditolak], '2026-12-10', '2026-12-10'), null);
    assert.equal(bentrokIzin(daftar, '2026-12-11', '2026-12-12').id, 'a');
    assert.equal(bentrokIzin(daftar, '2026-12-12', '2026-12-13'), null);
  });

  it('daftar bulan memuat rentang yang menyentuh bulan itu', () => {
    const lintas = izin({ id: 'l', mulai: '2026-11-30', selesai: '2026-12-02' });
    assert.deepEqual(izinBulan([lintas, daftar[1]], '2026-12').map((z) => z.id), ['b', 'l']);
    assert.deepEqual(izinBulan([lintas, daftar[1]], '2026-11').map((z) => z.id), ['l']);
  });
});

describe('tanpa keterangan dan rekap', () => {
  it('hanya status tanpa keterangan 14 hari terakhir yang belum ada pengajuannya', () => {
    const riwayat = [
      { tanggal: '2026-12-01', status: 'Tanpa Keterangan' },
      { tanggal: '2026-12-21', status: 'Tanpa Keterangan' },
      { tanggal: '2026-12-22', status: 'Tanpa Keterangan' },
      { tanggal: '2026-12-18', status: 'Hadir' },
    ];
    const tk = tanggalTanpaKeterangan(riwayat);
    assert.deepEqual(tk, ['2026-12-01', '2026-12-21', '2026-12-22']);
    assert.deepEqual(belumBerketerangan(tk, [izin({ mulai: '2026-12-22', selesai: '2026-12-22', status: 'Menunggu' })], '2026-12-23'), ['2026-12-21']);
    assert.deepEqual(tanggalTanpaKeterangan(undefined), []);
  });

  it('angka rekap dibaca apa adanya dari server', () => {
    const r = ringkasRekap({ rekap_perizinan: { sakit: 2, izin: { urusan_keluarga: 1, dispensasi: 0, lainnya: 3, total: 4 } } });
    assert.deepEqual(r, { sakit: 2, izin: 4, rinci: 'Keluarga 1, Lainnya 3' });
    assert.deepEqual(ringkasRekap(undefined), { sakit: 0, izin: 0, rinci: '' });
  });
});
