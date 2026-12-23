import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  bulanPresensi, isiHariIni, jamKerjaHariIni, rincianHari, tanggalTerpilih,
} from './aturanPresensiGuru.js';

const HARI = {
  tanggal: '2026-12-16', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:20:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
};
const baris = (tanggal, status, lain = {}) => ({ tanggal, status, masuk_at: null, pulang_at: null, terlambat_menit: null, ...lain });
const DAFTAR = [
  baris('2026-12-01', 'TERLAMBAT', { masuk_at: '2026-12-01T00:34:00Z', pulang_at: '2026-12-01T08:52:00Z', terlambat_menit: 19, hasil_lokasi: 'DALAM' }),
  baris('2026-12-02', 'HADIR', { masuk_at: '2026-12-01T23:36:00Z', hasil_lokasi: 'LUAR' }),
  baris('2026-12-03', 'IZIN'),
  baris('2026-12-04', 'SAKIT'),
  baris('2026-12-05', 'LIBUR'),
  baris('2026-12-06', 'LIBUR'),
  baris('2026-12-07', 'BELUM_PRESENSI'),
];

describe('bulan presensi', () => {
  it('menghitung hari sekolah yang sudah berlalu; hari ini yang belum presensi belum dihitung', () => {
    const b = bulanPresensi('2026-12', DAFTAR, '2026-12-08', 'Asia/Jakarta');
    assert.deepEqual(b.ringkas, { hadir: 1, terlambat: 1, izin: 1, sakit: 1, belum: 1, hari: 5, hadirTotal: 2 });
    assert.equal(b.persen, 40);
    assert.equal(b.kosongAwal, 1);
    assert.equal(b.sel.length, 31);
  });

  it('hari ini yang sudah ada catatan ikut dihitung', () => {
    const b = bulanPresensi('2026-12', [...DAFTAR, baris('2026-12-08', 'HADIR', { masuk_at: '2026-12-07T23:55:00Z' })], '2026-12-08', 'Asia/Jakarta');
    assert.equal(b.ringkas.hari, 6);
    assert.equal(b.ringkas.hadirTotal, 3);
  });

  it('sel memuat jam masuk; hanya hari sekolah yang sudah berlalu yang dapat dipilih', () => {
    const b = bulanPresensi('2026-12', DAFTAR, '2026-12-08', 'Asia/Jakarta');
    const [s1, , , , s5, , , s8, s9] = b.sel;
    assert.equal(s1.jam, '07.34');
    assert.equal(s1.bisaDipilih, true);
    assert.equal(s5.bisaDipilih, false);
    assert.equal(s8.sekarang, true);
    assert.match(s8.label, /hari ini$/);
    assert.equal(s9.kelas, 'depan');
    assert.equal(s9.bisaDipilih, false);
    assert.equal(s9.jam, '');
  });
});

describe('tanggal terpilih', () => {
  const sel = bulanPresensi('2026-12', DAFTAR, '2026-12-08', 'Asia/Jakarta').sel;
  it('pilihan pengguna dipakai bila dapat dipilih', () => {
    assert.equal(tanggalTerpilih(sel, '2026-12-03', '2026-12-08'), '2026-12-03');
  });
  it('tanpa pilihan: hari ini; pilihan bulan lain atau hari libur diabaikan', () => {
    assert.equal(tanggalTerpilih(sel, null, '2026-12-08'), '2026-12-08');
    assert.equal(tanggalTerpilih(sel, '2026-11-03', '2026-12-08'), '2026-12-08');
    assert.equal(tanggalTerpilih(sel, '2026-12-05', '2026-12-08'), '2026-12-08');
  });
  it('hari ini libur atau bulan lampau: hari sekolah terakhir; bulan tanpa hari sekolah: kosong', () => {
    const libur = bulanPresensi('2026-12', DAFTAR, '2026-12-06', 'Asia/Jakarta').sel;
    assert.equal(tanggalTerpilih(libur, null, '2026-12-06'), '2026-12-04');
    assert.equal(tanggalTerpilih(sel, null, '2027-01-05'), '2026-12-08');
    const semua = bulanPresensi('2027-01', [], '2026-12-08', 'Asia/Jakarta').sel;
    assert.equal(tanggalTerpilih(semua, null, '2026-12-08'), null);
  });
});

describe('rincian hari', () => {
  const opsi = { zona: 'Asia/Jakarta', hariIni: '2026-12-08', jabatan: 'kepala sekolah' };
  it('hari bermasuk: empat butir dari server, lokasi dari hasil_lokasi', () => {
    const r = rincianHari('2026-12-01', DAFTAR[0], opsi);
    assert.equal(r.judul, 'Selasa, 1 Desember 2026');
    assert.deepEqual(r.tag, { nada: 'ms', ikon: 'clk', teks: 'Terlambat' });
    assert.equal(r.ket, null);
    assert.deepEqual(r.nilai.map((n) => [n.label, n.isi]), [
      ['Jam masuk', '07.34'], ['Jam pulang', '15.52'], ['Terlambat', '19 menit'], ['Lokasi', 'Dalam radius sekolah'],
    ]);
  });

  it('data yang tidak ada hanya kosong pada butirnya', () => {
    const r = rincianHari('2026-12-02', DAFTAR[1], opsi);
    assert.deepEqual(r.nilai.map((n) => n.isi), ['06.36', null, null, 'Di luar radius sekolah']);
  });

  it('izin, sakit, dan belum presensi berupa keterangan tanpa mengarang alasan', () => {
    assert.match(rincianHari('2026-12-03', DAFTAR[2], opsi).ket, /izin/i);
    assert.match(rincianHari('2026-12-04', DAFTAR[3], opsi).ket, /sakit/i);
    assert.equal(rincianHari('2026-12-07', DAFTAR[6], opsi).ket, 'Tidak ada catatan presensi masuk maupun pulang pada hari ini.');
    assert.equal(rincianHari('2026-12-08', undefined, opsi).judul, 'Selasa, 8 Desember 2026 (hari ini)');
    assert.equal(rincianHari('2026-12-08', undefined, opsi).tag.teks, 'Belum presensi');
  });

  it('izin yang sudah telanjur masuk tetap menampilkan jamnya', () => {
    const r = rincianHari('2026-12-03', baris('2026-12-03', 'IZIN', { masuk_at: '2026-12-03T00:00:00Z' }), opsi);
    assert.equal(r.nilai[0].isi, '07.00');
  });

  it('hasil koreksi dengan tanda TIDAK_ADA: baris Tanda tidak tampil, lokasi tidak tersedia tetap', () => {
    const koreksi = {
      ...DAFTAR[1], hasil_lokasi: 'TIDAK_ADA', tanda: ['TIDAK_ADA'], sumber: 'KOREKSI', koreksi: { alasan: 'Mesin gangguan' },
    };
    const r = rincianHari('2026-12-02', koreksi, opsi);
    assert.equal(r.nilai.find((n) => n.label === 'Lokasi').isi, 'Lokasi tidak tersedia');
    assert.deepEqual(r.catatan, ['Dikoreksi oleh kepala sekolah. Alasan: Mesin gangguan']);
    const i = isiHariIni({ ...HARI, keadaan: 'SELESAI', status: 'HADIR', masuk_at: '2026-12-16T00:00:00Z', hasil_lokasi: 'TIDAK_ADA', tanda: ['TIDAK_ADA'] }, 'Asia/Jakarta');
    assert.doesNotMatch(i.catatan.map((c) => c.teks).join(' '), /Tanda/);
    assert.equal(i.nilai.find((n) => n.label === 'Lokasi').isi, 'Lokasi tidak tersedia');
  });

  it('koreksi dan tanda perangkat tetap terbaca', () => {
    const r = rincianHari('2026-12-02', { ...DAFTAR[1], koreksi: { alasan: 'Lupa menekan Masuk' }, tanda: ['PERANGKAT_BARU'] }, opsi);
    assert.deepEqual(r.catatan, ['Tanda: Perangkat baru.', 'Dikoreksi oleh kepala sekolah. Alasan: Lupa menekan Masuk']);
  });
});

describe('jam kerja hari ini', () => {
  it('jam masuk dan pulang dari server, tanpa jendela jam tetap', () => {
    const j = jamKerjaHariIni(HARI);
    assert.deepEqual(j.baris.map((b) => [b.judul, b.nilai]), [['Jam masuk', '07.00'], ['Jam pulang', '15.20']]);
    assert.doesNotMatch(JSON.stringify(j), /dibuka|05\.30|Sabtu/);
  });
  it('hari kerja tanpa jam: kalimat dan tanda hubung tetap', () => {
    const j = jamKerjaHariIni({ ...HARI, jam_masuk: null, jam_pulang: null });
    assert.equal(j.sub, 'Belum ada jam kerja untuk hari ini.');
    assert.deepEqual(j.baris.map((b) => b.nilai), ['-', '-']);
  });
  it('hari libur: kartu tidak ada, dengan atau tanpa jam kerja dari server', () => {
    assert.equal(jamKerjaHariIni({ ...HARI, keadaan: 'LIBUR' }), null);
    assert.equal(jamKerjaHariIni({ ...HARI, keadaan: 'LIBUR', jam_masuk: null, jam_pulang: null }), null);
    assert.ok(jamKerjaHariIni({ ...HARI, keadaan: 'SELESAI' }));
  });
  it('hari libur: tidak ada kalimat jam kerja di kartu presensi', () => {
    const i = isiHariIni({ ...HARI, keadaan: 'LIBUR' }, 'Asia/Jakarta');
    assert.equal(i.tag.teks, 'Libur');
    assert.deepEqual(i.catatan.map((c) => c.teks), ['Tidak ada presensi pada hari libur.']);
    assert.doesNotMatch(JSON.stringify(i), /jam kerja/i);
  });
});

describe('kartu hari ini', () => {
  const teks = (i) => i.catatan.map((c) => c.teks);
  it('bisa masuk: tombol Presensi masuk, tanpa janji jam buka', () => {
    const i = isiHariIni(HARI, 'Asia/Jakarta');
    assert.deepEqual([i.tombol, i.label, i.tag.teks], ['MASUK', 'Presensi masuk', 'Belum presensi']);
    assert.deepEqual(i.nilai.map((n) => n.isi), ['-', '-', '-']);
    assert.doesNotMatch(teks(i).join(' '), /dibuka/);
  });

  it('sudah masuk terlambat: tombol pulang dan catatan terlambat dari server', () => {
    const i = isiHariIni({
      ...HARI, keadaan: 'SUDAH_MASUK', status: 'TERLAMBAT', masuk_at: '2026-12-16T00:25:00Z', terlambat_menit: 18, hasil_lokasi: 'DALAM', tanda: ['PERANGKAT_BARU'],
    }, 'Asia/Jakarta');
    assert.deepEqual([i.tombol, i.label], ['PULANG', 'Presensi pulang']);
    assert.deepEqual(i.catatan.filter((c) => c.jenis === 'terlambat').map((c) => c.teks), ['Terlambat 18 menit. Jam masuk 07.00.']);
    assert.ok(teks(i).includes('Tanda: Perangkat baru.'));
    assert.deepEqual(i.nilai.map((n) => n.isi), ['07.25', '-', 'Dalam radius sekolah']);
  });

  it('selesai, libur, dan izin: tanpa tombol', () => {
    const selesai = isiHariIni({ ...HARI, keadaan: 'SELESAI', status: 'HADIR' }, 'Asia/Jakarta');
    assert.equal(selesai.tombol, null);
    assert.equal(selesai.catatan[0].jenis, 'ok');
    const libur = isiHariIni({ ...HARI, keadaan: 'LIBUR', status: 'LIBUR' }, 'Asia/Jakarta');
    assert.deepEqual([libur.tombol, libur.tag.teks, teks(libur)[0]], [null, 'Libur', 'Tidak ada presensi pada hari libur.']);
    assert.equal(isiHariIni({ ...HARI, keadaan: 'IZIN', status: 'IZIN' }, 'Asia/Jakarta').tombol, null);
  });

  it('jam kerja belum diatur: ada keterangan, tombol tetap mengikuti server', () => {
    const i = isiHariIni({ ...HARI, jam_masuk: null, jam_pulang: null }, 'Asia/Jakarta');
    assert.equal(i.tombol, 'MASUK');
    assert.ok(teks(i).some((t) => t.startsWith('Jam kerja belum diatur untuk hari ini.')));
  });
});
