import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  aksiPresensi, bulanDariTanggal, kalenderPresensi, nilaiPresensi, sapaanWaktu, tagPresensi, titikJam,
} from './presensiDasbor.js';

const HARI = {
  tanggal: '2026-12-16', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
};

describe('tagPresensi', () => {
  it('status ke nada dan label', () => {
    assert.deepEqual(tagPresensi({ ...HARI, status: 'HADIR' }), { nada: 'm', ikon: 'chk', teks: 'Hadir' });
    assert.deepEqual(tagPresensi({ ...HARI, status: 'TERLAMBAT' }), { nada: 'ms', ikon: 'clk', teks: 'Terlambat' });
    assert.deepEqual(tagPresensi({ ...HARI, status: 'LIBUR', keadaan: 'LIBUR' }), { nada: null, ikon: 'cal', teks: 'Libur' });
    assert.deepEqual(tagPresensi({ ...HARI, status: 'IZIN', keadaan: 'IZIN' }), { nada: null, ikon: 'doc', teks: 'Izin' });
    assert.deepEqual(tagPresensi({ ...HARI, status: 'SAKIT', keadaan: 'SAKIT' }), { nada: null, ikon: 'pls', teks: 'Sakit' });
    assert.deepEqual(tagPresensi(HARI), { nada: null, ikon: 'dash', teks: 'Belum presensi' });
  });
});

describe('nilaiPresensi', () => {
  it('jam di zona sekolah, lokasi dari hasil server, tanda hubung bila tidak ada', () => {
    const v = nilaiPresensi({ ...HARI, keadaan: 'SUDAH_MASUK', status: 'HADIR', masuk_at: '2026-12-15T23:42:00Z', hasil_lokasi: 'DALAM' });
    assert.deepEqual(v, { masuk: '06.42', pulang: '-', lokasi: 'Dalam radius sekolah', terlambat: null });
    assert.deepEqual(nilaiPresensi(HARI), { masuk: '-', pulang: '-', lokasi: '-', terlambat: null });
  });
  it('terlambat_menit dari server tampil bila status Terlambat', () => {
    const v = nilaiPresensi({ ...HARI, keadaan: 'SUDAH_MASUK', status: 'TERLAMBAT', masuk_at: '2026-12-16T00:25:00Z', terlambat_menit: 25 });
    assert.equal(v.terlambat, 'Terlambat 25 menit');
  });
  it('tanpa terlambat_menit tidak ada keterangan (tidak mengarang)', () => {
    assert.equal(nilaiPresensi({ ...HARI, status: 'TERLAMBAT', masuk_at: '2026-12-16T00:25:00Z' }).terlambat, null);
  });
});

describe('aksiPresensi', () => {
  it('belum masuk: tombol masuk berlokasi, tanpa jendela jam tetap', () => {
    const a = aksiPresensi(HARI);
    assert.equal(a.tombol, 'MASUK');
    assert.equal(a.label, 'Presensi masuk');
    assert.match(a.catatan, /lokasi/i);
    assert.doesNotMatch(a.catatan, /05\.30|QR/);
  });
  it('sudah masuk: tombol pulang, rencana jam pulang dari server', () => {
    const a = aksiPresensi({ ...HARI, keadaan: 'SUDAH_MASUK', status: 'HADIR' });
    assert.equal(a.tombol, 'PULANG');
    assert.equal(a.label, 'Presensi pulang');
    assert.equal(a.catatan, 'Jam pulang menurut jadwal sekolah 15.00.');
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'SUDAH_MASUK', jam_pulang: '16:30:00' }).catatan, 'Jam pulang menurut jadwal sekolah 16.30.');
  });
  it('sudah masuk tanpa jam pulang terjadwal: catatan umum', () => {
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'SUDAH_MASUK', jam_pulang: null }).catatan, 'Tekan Pulang saat selesai bertugas.');
  });
  it('sebelum jam pulang tombol nonaktif; sesudah pulang ditandai selesai', () => {
    const masuk = { ...HARI, keadaan: 'SUDAH_MASUK', status: 'HADIR' };
    const terkunci = aksiPresensi({ ...masuk, boleh_pulang: false, waktu_server: '2026-12-16T09:00:00+07:00' });
    assert.equal(terkunci.nonaktif, true);
    assert.equal(terkunci.catatan, 'Presensi pulang dibuka pukul 15.00.');
    assert.equal(aksiPresensi(masuk).nonaktif, false);
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'SELESAI' }).selesai, true);
    assert.equal(aksiPresensi(HARI).selesai, undefined);
  });
  it('zona sekolah diteruskan; izin sesudah masuk tetap diterangkan', () => {
    const masuk = { ...HARI, zona: undefined, keadaan: 'SUDAH_MASUK', status: 'HADIR', waktu_server: '2026-12-16T06:00:00Z' };
    assert.equal(aksiPresensi(masuk, 'Asia/Jayapura').nonaktif, false);
    assert.equal(aksiPresensi(masuk).nonaktif, true);
    assert.match(aksiPresensi({ ...masuk, status: 'IZIN', boleh_pulang: true }).catatan, /^Ada izin yang disetujui\./);
  });
  it('selesai, libur, izin, dan keadaan asing tanpa tombol', () => {
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'SELESAI' }).tombol, null);
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'SELESAI' }).catatan, 'Presensi hari ini lengkap. Terima kasih.');
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'LIBUR' }).catatan, 'Tidak ada presensi pada hari libur.');
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'IZIN', status: 'IZIN' }).tombol, null);
    assert.equal(aksiPresensi({ ...HARI, keadaan: 'ANEH' }).tombol, null);
  });
});

describe('kalenderPresensi', () => {
  const daftar = [
    { tanggal: '2026-12-01', status: 'HADIR', masuk_at: '2026-11-30T23:50:00Z' },
    { tanggal: '2026-12-02', status: 'TERLAMBAT', masuk_at: '2026-12-02T01:10:00Z', terlambat_menit: 70 },
    { tanggal: '2026-12-03', status: 'IZIN' },
    { tanggal: '2026-12-04', status: 'SAKIT' },
    { tanggal: '2026-12-05', status: 'LIBUR' },
    { tanggal: '2026-12-06', status: 'LIBUR' },
    { tanggal: '2026-12-07', status: 'BELUM_PRESENSI' },
    { tanggal: '2026-12-08', status: 'HADIR', masuk_at: '2026-12-07T23:55:00Z' },
  ];
  const k = kalenderPresensi('2026-12', daftar, '2026-12-08', 'Asia/Jakarta');

  it('kolom pertama hari Senin; 31 hari; kosong sebelum tanggal 1 (1 Des 2026 hari Selasa)', () => {
    assert.equal(k.kosongAwal, 1);
    assert.equal(k.sel.length, 31);
  });
  it('kelas per hari: hadir, terlambat, izin, sakit, libur, belum, depan; hari ini ditandai', () => {
    assert.deepEqual(k.sel.slice(0, 8).map((s) => s.kelas), ['hadir', 'terlambat', 'izin', 'sakit', 'libur', 'libur', 'belum', 'hadir']);
    assert.equal(k.sel[7].sekarang, true);
    assert.equal(k.sel[8].kelas, 'depan');
    assert.equal(k.sel[8].sekarang, false);
  });
  it('label tiap hari memuat status dan jam masuk dari server', () => {
    assert.equal(k.sel[0].label, 'Selasa, 1 Des 2026: Hadir, masuk 06.50');
    assert.equal(k.sel[4].label, 'Sabtu, 5 Des 2026: libur');
    assert.equal(k.sel[20].label, 'Senin, 21 Des 2026: belum berlangsung');
  });
  it('ringkasan: hari sekolah berlalu tidak termasuk libur dan hari depan; hadir mencakup terlambat', () => {
    assert.deepEqual(k.ringkas, { hadir: 2, terlambat: 1, izin: 1, sakit: 1, belum: 1, hari: 6, hadirTotal: 3 });
    assert.equal(k.persen, 50);
  });
  it('baris BELUM_PRESENSI dari server tetap dinilai, bukan hadir (guru mengajar bukan Hadir)', () => {
    assert.equal(k.sel[6].kelas, 'belum');
    assert.equal(k.sel[6].label, 'Senin, 7 Des 2026: Belum presensi');
  });
});

describe('kalenderPresensi: hanya tanggal yang dikirim server yang dinilai', () => {
  // Riwayat sendiri berisi satu baris per tanggal sejak pegawai mulai bekerja, juga hari yang belum presensi.
  const susun = (daftar, hariIni = '2026-12-12') => kalenderPresensi('2026-12', daftar, hariIni, 'Asia/Jakarta', '2026-10-01');
  const sejak10 = [{ tanggal: '2026-12-10', status: 'HADIR' }, { tanggal: '2026-12-11', status: 'BELUM_PRESENSI' }];

  it('tanggal sebelum pegawai mulai bekerja tidak dihitung belum presensi', () => {
    const k = susun(sejak10);
    assert.ok(k.sel.slice(0, 9).every((s) => s.kelas === 'depan' && s.ikon === null));
    assert.equal(k.sel[0].label, 'Selasa, 1 Des 2026: presensi belum dicatat');
    assert.equal(k.sel[10].kelas, 'belum');
    assert.deepEqual([k.ringkas.hadir, k.ringkas.belum, k.ringkas.hari], [1, 2, 3]);
  });

  it('hari ini tanpa baris tetap belum presensi bila bulan itu sudah punya baris', () => {
    assert.equal(susun(sejak10).sel[11].kelas, 'belum');
  });

  it('hari ini dengan baris BELUM_PRESENSI saja (mulai bekerja hari ini) tetap belum presensi', () => {
    const k = susun([{ tanggal: '2026-12-12', status: 'BELUM_PRESENSI' }]);
    assert.equal(k.sel[11].kelas, 'belum');
    assert.equal(k.ringkas.hari, 1);
  });

  it('bulan tanpa baris: tidak ada yang dinilai, termasuk hari ini', () => {
    for (const daftar of [[], undefined]) {
      const k = susun(daftar);
      assert.ok(k.sel.every((s) => s.kelas === 'depan'));
      assert.equal(k.ringkas.hari, 0);
      assert.equal(k.sel[11].sekarang, true);
    }
  });
});

describe('titikJam', () => {
  it('jam memakai titik seperti rancangan', () => {
    assert.equal(titikJam('06:42'), '06.42');
    assert.equal(titikJam(null), null);
  });
});

describe('bulanDariTanggal dan sapaan', () => {
  it('bulan YYYY-MM', () => assert.equal(bulanDariTanggal('2026-12-16'), '2026-12'));
  it('sapaan menurut jam zona sekolah', () => {
    const t = new Date('2026-12-16T01:00:00Z');
    assert.equal(sapaanWaktu('Asia/Jakarta', t), 'Selamat pagi');
    assert.equal(sapaanWaktu('Asia/Jayapura', new Date('2026-12-16T12:00:00Z')), 'Selamat malam');
  });
});
