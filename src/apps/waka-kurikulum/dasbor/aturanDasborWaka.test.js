import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  TINGGI_DOKUMEN, TINGGI_PLOT_MAKS, hariSekolah, jenisBawaan, jenisGuru, rincianTerlambat, selisihHari, susunJenis,
  tanggalPendek, teksTenggat, tenggatTerdekat, tinggiSegmen, ukuranKolom, urlDaftarGuru, waktuDiperbarui,
} from './aturanDasborWaka.js';

const ZONA = 'Asia/Jakarta';
const KINI = new Date('2026-12-20T10:00:00+07:00');
const r = (lain = {}) => ({ total: 12, disetujui: 0, menunggu_validasi: 0, perlu_revisi: 0, belum_unggah: 0, terlambat: 0, ...lain });
const jenis = (kode, singkat = kode.toUpperCase()) => ({ kode, label: `Jenis ${kode}`, label_singkat: singkat });
const dl = (kode, tanggal) => ({ jenis: { kode }, deadline: `${tanggal}T23:59:00+07:00`, tanggal_deadline: tanggal, jam_deadline: '23:59' });
const susun = (perJenis, deadline) => susunJenis({ perJenis, deadline, zona: ZONA, kini: KINI });

describe('tanggal dalam zona sekolah', () => {
  it('hari mengikuti zona sekolah, bukan UTC', () => {
    const saat = new Date('2026-12-20T23:30:00Z');
    assert.equal(hariSekolah('Asia/Jayapura', saat), '2026-12-21');
    assert.equal(hariSekolah('UTC', saat), '2026-12-20');
  });

  it('selisih hari kalender melewati pergantian tahun, dan tanggal pendek berbahasa Indonesia', () => {
    assert.equal(selisihHari('2026-12-30', '2027-01-04'), 5);
    assert.equal(selisihHari('2026-12-22', '2026-12-22'), 0);
    assert.equal(tanggalPendek('2026-08-05'), '5 Agu 2026');
  });

  it('waktu diperbarui menyebut hari ini hanya pada tanggal yang sama', () => {
    assert.equal(waktuDiperbarui(new Date('2026-12-20T15:40:00+07:00').getTime(), ZONA, KINI), 'Hari ini, 15.40');
    assert.equal(waktuDiperbarui(new Date('2026-12-19T08:05:00+07:00').getTime(), ZONA, KINI), '19 Des 2026, 08.05');
    assert.equal(waktuDiperbarui(0, ZONA, KINI), undefined);
  });
});

describe('tenggat per jenis', () => {
  const perJenis = [
    { jenis: jenis('sil', 'Silabus'), ringkasan: r({ belum_unggah: 3 }) },
    { jenis: jenis('cp', 'CP'), ringkasan: r() },
    { jenis: jenis('tp', 'TP'), ringkasan: r({ belum_unggah: 5 }) },
    { jenis: jenis('atp', 'ATP'), ringkasan: r({ belum_unggah: 8 }) },
  ];
  const daftar = susun(perJenis, [dl('sil', '2026-12-11'), dl('cp', '2026-12-21'), dl('tp', '2026-12-22')]);

  it('teks mengikuti rancangan: lewat, sisa hari, lengkap, belum diatur, dan arsip', () => {
    assert.deepEqual(daftar.map((q) => teksTenggat(q)), [
      'Tenggat lewat, 11 Des 2026', 'Lengkap', 'Tenggat 22 Des 2026, 2 hari lagi', 'Belum ada tenggat',
    ]);
    assert.equal(teksTenggat(daftar[0], { arsip: true }), 'Semester arsip');
    assert.equal(teksTenggat(susun(perJenis, [dl('sil', '2026-12-20')])[0]), 'Tenggat 20 Des 2026, hari ini');
  });

  it('selama daftar tenggat belum dimuat tidak disebut "belum ada tenggat"', () => {
    const tanpa = susun(perJenis, undefined);
    assert.deepEqual(tanpa.map((q) => teksTenggat(q)), [undefined, 'Lengkap', undefined, undefined]);
    assert.equal(tenggatTerdekat(tanpa), null);
  });

  it('tenggat terdekat melewati yang sudah lewat dan yang dokumennya lengkap', () => {
    assert.equal(tenggatTerdekat(daftar).kode, 'tp');
    assert.equal(tenggatTerdekat(susun(perJenis, [dl('sil', '2026-12-11'), dl('cp', '2026-12-21')])), null);
  });

  it('jenis yang disorot: paling banyak belum diunggah', () => {
    assert.equal(jenisBawaan(daftar), 'atp');
    assert.equal(jenisBawaan([]), '');
  });
});

describe('grafik kolom', () => {
  const daftar = (sudah, belum) => [{ x: r({ total: sudah + belum, belum_unggah: belum }) }];

  it('dokumen sedikit memakai 14 px rancangan', () => {
    assert.deepEqual(ukuranKolom(daftar(8, 9)), { atas: 8, bawah: 9, unit: TINGGI_DOKUMEN });
    assert.equal(tinggiSegmen(3, TINGGI_DOKUMEN), 39);
  });

  it('dokumen banyak diperkecil supaya plot tidak melewati batas, dan segmen tetap terlihat', () => {
    const u = ukuranKolom(daftar(300, 200));
    assert.equal((u.atas + u.bawah) * u.unit, TINGGI_PLOT_MAKS);
    assert.equal(tinggiSegmen(1, u.unit), 3);
  });
});

describe('rangkuman per guru', () => {
  const daftar = susun(
    [{ jenis: jenis('sil', 'Silabus'), ringkasan: r() }, { jenis: jenis('tp', 'TP'), ringkasan: r() }],
    [dl('sil', '2026-12-11'), dl('tp', '2026-12-22')],
  );
  const guru = { ringkasan_jenis: { sil: r({ belum_unggah: 2, terlambat: 3 }), tp: r({ belum_unggah: 1, perlu_revisi: 2 }) } };

  it('jenis disebut dengan jumlahnya', () => {
    assert.equal(jenisGuru(guru, daftar, 'perlu_revisi'), 'TP (2)');
  });

  it('terlambat dibagi: belum diunggah pada jenis yang lewat, sisanya diunggah terlambat', () => {
    assert.deepEqual(rincianTerlambat(guru, daftar), { jenis: 'Silabus (3)', total: 3, belum: 2, diunggahTerlambat: 1 });
  });

  it('tanpa daftar tenggat pembagiannya tidak dikarang', () => {
    const tanpa = susun([{ jenis: jenis('sil', 'Silabus'), ringkasan: r() }], undefined);
    assert.deepEqual(rincianTerlambat(guru, tanpa), { jenis: 'Silabus (3)', total: 3, belum: null, diunggahTerlambat: null });
  });
});

describe('alamat daftar guru', () => {
  it('membawa semester dan saringan', () => {
    assert.equal(urlDaftarGuru({ semesterId: 's1', status: 'terlambat' }), '/dashboard/waka-kurikulum/perangkat-ajar?semester=s1&status=terlambat');
    assert.equal(urlDaftarGuru({ semesterId: 's1', jenis: 'tp' }), '/dashboard/waka-kurikulum/perangkat-ajar?semester=s1&jenis=tp');
    assert.equal(urlDaftarGuru({}), '/dashboard/waka-kurikulum/perangkat-ajar');
  });
});
