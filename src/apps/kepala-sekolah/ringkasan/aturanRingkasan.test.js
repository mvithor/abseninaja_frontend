// Aturan murni Ringkasan kepala sekolah: hanya angka dari data yang ADA; yang menunggu K1 tidak dikarang.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { csvPmb, csvRingkasan, muridHariIni, pegawaiHariIni, ringkasSesiHariIni, susunBatang } from './aturanRingkasan.js';

describe('angka utama', () => {
  it('murid hadir = hadir dan terlambat; libur dan tanpa angka tidak menjadi nol', () => {
    const hari = { sifat: 'MASUK_KBM' };
    assert.equal(muridHariIni({ hadir: 2, hadir_termasuk_terlambat: 3, terlambat: 1, murid_wajib: 4 }, hari).hadir, 3);
    assert.equal(muridHariIni({ hadir: null }, { sifat: 'LIBUR' }).keadaan, 'libur');
    assert.equal(muridHariIni({}, hari).keadaan, 'tanpa_data');
    assert.equal(muridHariIni({ status: 'galat' }, hari).keadaan, 'galat');
  });

  it('pegawai: hadir dan terlambat dari total; persen hanya bila total ada', () => {
    assert.deepEqual(pegawaiHariIni({ total: 78, HADIR: 70, TERLAMBAT: 4 }), { hadir: 74, total: 78, persen: 94.9 });
    assert.deepEqual(pegawaiHariIni({ total: 0 }), { kosong: true });
    assert.equal(pegawaiHariIni(undefined), null);
  });
});

describe('sesi hari ini', () => {
  const s = (sesiId, status, jamMulai, ubah = {}) => ({ sesiId, status, jamMulai, jamSelesai: '23:00', kelas: { nama: sesiId }, guru: { pegawaiId: sesiId, nama: 'G' }, ...ubah });

  it('menghitung sesi pengganti yang belum diisi dan jam yang masih menunggu', () => {
    const baru = s('baru', 'belum_diisi', '07:00', { wajibIsi: true, menungguPengganti: true, penggantian: { lengkap: false, pengganti: [{ nama: 'Budi' }] } });
    const lama = s('lama', 'guru_berhalangan', '08:00', { penggantian: { lengkap: true, pengganti: [{ nama: 'Sari' }] } });
    const r = ringkasSesiHariIni([baru, lama]);
    assert.equal(r.hitung.belum_diisi, 1);
    assert.deepEqual(r.belum.map((x) => x.sesiId), ['baru']);
    assert.equal(r.tanpaGuru.jumlah, 1);
    assert.match(r.tanpaGuru.teks, /Sebagian jam/);
  });

  it('hitungan, sesi tanpa guru, dan lima sesi belum diisi terawal', () => {
    const daftar = [
      s('c', 'belum_diisi', '10:00'), s('a', 'belum_diisi', '07:00'), s('n', 'guru_nonaktif', '07:00'), s('z', 'guru_berhalangan', '08:00'),
      s('j', 'berlangsung', '09:00'), s('o', 'sudah_diisi', '07:00'), s('m', 'belum_mulai', '13:00'),
    ];
    const r = ringkasSesiHariIni(daftar);
    assert.deepEqual([r.total, r.hitung.belum_diisi, r.hitung.berlangsung, r.hitung.sudah_diisi, r.hitung.belum_mulai], [7, 2, 1, 1, 1]);
    assert.deepEqual(r.belum.map((x) => x.sesiId), ['a', 'c']);
    assert.equal(r.tanpaGuru.jumlah, 2);
    assert.equal(r.tanpaGuru.teks, '2 guru: 1 nonaktif, 1 izin atau sakit');
  });
});

describe('kalimat saat tidak ada sesi belum diisi', () => {
  const s = (status, jamMulai) => ({ sesiId: `${status}${jamMulai}`, status, jamMulai, jamSelesai: '23:00', kelas: { nama: 'A' }, guru: null });
  const kosong = (...daftar) => ringkasSesiHariIni(daftar).kosong;

  it('belum ada sesi yang mulai: menyebut jam sesi pertama, ikon jam', () => {
    assert.deepEqual(kosong(s('belum_mulai', '09:00'), s('belum_mulai', '07:00'), s('guru_nonaktif', '06:00')),
      { ikon: 'clock', teks: 'Belum ada yang perlu diisi. Sesi pertama mulai pukul 07:00.' });
  });

  it('tidak ada yang lewat tetapi ada yang berlangsung', () => {
    assert.deepEqual(kosong(s('berlangsung', '07:00'), s('belum_mulai', '09:00'), s('sudah_diisi', '06:00')),
      { ikon: 'okc', teks: 'Tidak ada sesi yang lewat tanpa absensi. 1 sesi sedang berlangsung.' });
  });

  it('selain itu: semua yang sudah berlangsung sudah diisi', () => {
    for (const daftar of [[s('sudah_diisi', '07:00'), s('belum_mulai', '09:00')], [s('sudah_diisi', '07:00')], [s('guru_nonaktif', '07:00')]]) {
      assert.deepEqual(kosong(...daftar), { ikon: 'okc', teks: 'Semua sesi yang sudah berlangsung sudah diisi.' });
    }
  });
});

describe('tren', () => {
  const t = (tanggal, hadir, sakit, izin, alpa, total) => ({ tanggal, label: tanggal, libur: false, tanpaData: false, hadir, sakit, izin, alpa, total });

  it('batang = tidak hadir; persen hanya bila setiap hari membawa total dan hadir', () => {
    const lengkap = susunBatang({ titik: [t('2027-01-19', 90, 4, 3, 3, 100), t('2027-01-20', 95, 1, 0, 1, 100)] });
    assert.deepEqual(lengkap.batang.map((b) => b.absen), [10, 2]);
    assert.equal(lengkap.rataAbsen, 6);
    assert.equal(lengkap.rataPersen, 92.5);
    assert.deepEqual([lengkap.terbanyak.absen, lengkap.tersedikit.absen], [10, 2]);
    const kurang = susunBatang({ titik: [t('2027-01-19', null, 4, 3, 3, null)] });
    assert.equal(kurang.rataPersen, null);
    assert.equal(kurang.rataAbsen, 10);
  });

  it('libur dan hari tanpa angka tidak ikut dirata-rata', () => {
    const r = susunBatang({ titik: [{ tanggal: '2027-01-24', libur: true }, { tanggal: '2027-01-23', tanpaData: true, libur: false }] });
    assert.equal(r.rataAbsen, null);
    assert.deepEqual(r.batang.map((b) => b.absen), [null, null]);
  });
});


describe('unduh ringkasan', () => {
  it('hanya angka yang tampil; sel yang diawali rumus dinetralkan; tanpa nama murid atau guru', () => {
    const csv = csvRingkasan({
      sekolah: '=SMK', tanggal: '2027-01-25', murid: { keadaan: 'angka', hadir: 990, terlambat: 12 }, pegawai: { hadir: 74, total: 78 },
      izin: { murid: 2, pegawai: 3 }, bk: 0, sesi: { total: 7, hitung: { berlangsung: 1, belum_diisi: 2, sudah_diisi: 1, belum_mulai: 1 }, tanpaGuru: { jumlah: 2 } },
      kelas: [{ kelas: '+X', alpa: 6, hadir: 24, wajib: 30, persen: 80 }], pmb: { aktif: true, total: 158, menunggu: 9, diterima: 109 },
    });
    assert.match(csv, /"Sekolah","'=SMK"/);
    assert.match(csv, /"Murid hadir","990"/);
    assert.match(csv, /"'\+X","24","30","80","6"/);
    assert.doesNotMatch(csv, /Murid Bernama|Sri/);
  });
});

describe('unduh PMB', () => {
  it('angka yang tampil; yang tidak ada ditulis "-", bukan 0; nama gelombang tidak dibaca sebagai rumus', () => {
    const csv = csvPmb({
      periode: 'PMB 2027', total: 12, menunggu: null, diterima: 0,
      berkas: [{ label: 'Disetujui', nilai: 5 }], gelombang: [{ nama: '=G1', total: null }],
    });
    assert.match(csv, /"Total pendaftar","12"/);
    assert.match(csv, /"Menunggu verifikasi","-"/);
    assert.match(csv, /"Diterima","0"/);
    assert.match(csv, /"Berkas Disetujui","5"/);
    assert.match(csv, /"'=G1","-"/);
  });
});

describe('sesi tanpa guru dengan penunjukan', () => {
  const izin = (sesiId, ubah = {}) => ({ sesiId, status: 'guru_berhalangan', jamMulai: '07:00', jamSelesai: '08:00', kelas: { nama: sesiId }, guru: { pegawaiId: sesiId, nama: 'G' }, ...ubah });
  it('yang penunjukannya lengkap tidak dihitung; angka server dipakai bila ada', () => {
    const daftar = [izin('a'), izin('b', { penggantian: { lengkap: true, pengganti: [{ nama: 'Budi' }] } })];
    assert.equal(ringkasSesiHariIni(daftar).tanpaGuru.jumlah, 1);
    assert.equal(ringkasSesiHariIni(daftar, 4).tanpaGuru.jumlah, 4);
  });
});
