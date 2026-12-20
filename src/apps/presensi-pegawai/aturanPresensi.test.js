// Aturan murni presensi pegawai. Dijalankan di dua zona proses (TZ) oleh uji zona di berkas lain; di sini semua
// hitungan memakai zona sekolah eksplisit sehingga hasilnya tidak bergantung zona peramban.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_AKURASI_BURUK_M, HARI_RIWAYAT_MAKS, JEDA_BAWAAN_DETIK, adalahBadanBerlokasi, aturanMasuk, aturanPulang, badanMasuk, barisTampilan, catatanMasuk, catatanPulang,
  daftarKategori, daftarTanda, jamDiZona, jamRencana, jamSekarangDiZona, jedaDariRetryAfter, kendaliHariIni, labelLokasi,
  labelStatus, labelTanda, nilaiRingkasan, offsetMenit, rentangBawaanRiwayat, saringRekap, tanggalDiZona,
  tanggalPendek, teksTerlambat, validasiAlasan, validasiKoreksi, validasiRentang, waktuKeIso, warnaStatus,
} from './aturanPresensi.js';

const WIB = 'Asia/Jakarta';
// 12 Des 2026 10:00 WIB = 03:00 UTC
const SEKARANG = new Date('2026-12-12T03:00:00Z');

describe('badan Masuk', () => {
  it('tiga angka valid diteruskan; bentuk GeolocationCoordinates dan bentuk kontrak sama', () => {
    assert.deepEqual(badanMasuk({ latitude: -6.2, longitude: 106.8, accuracy: 12.5 }), { lintang: -6.2, bujur: 106.8, akurasi: 12.5 });
    assert.deepEqual(badanMasuk({ lintang: -6.2, bujur: 106.8, akurasi: 0 }), { lintang: -6.2, bujur: 106.8, akurasi: 0 });
    assert.equal(adalahBadanBerlokasi(badanMasuk({ lintang: 1, bujur: 1, akurasi: 1 })), true);
  });

  it('batas lintang, bujur, dan akurasi: di luar batas atau tidak lengkap menjadi badan kosong', () => {
    assert.deepEqual(badanMasuk({ lintang: 90, bujur: 180, akurasi: 5 }), { lintang: 90, bujur: 180, akurasi: 5 });
    assert.deepEqual(badanMasuk({ lintang: -90, bujur: -180, akurasi: 5 }), { lintang: -90, bujur: -180, akurasi: 5 });
    for (const buruk of [
      { lintang: 90.0001, bujur: 0, akurasi: 5 },
      { lintang: -90.0001, bujur: 0, akurasi: 5 },
      { lintang: 0, bujur: 180.0001, akurasi: 5 },
      { lintang: 0, bujur: -180.0001, akurasi: 5 },
      { lintang: 0, bujur: 0, akurasi: -1 },
      { lintang: 0, bujur: 0 },
      { lintang: 0, akurasi: 5 },
      { bujur: 0, akurasi: 5 },
      { lintang: '1', bujur: 1, akurasi: 1 },
      { lintang: NaN, bujur: 1, akurasi: 1 },
      { lintang: 1, bujur: Infinity, akurasi: 1 },
      { lintang: 1, bujur: 1, akurasi: null },
    ]) {
      assert.deepEqual(badanMasuk(buruk), {}, JSON.stringify(buruk));
    }
    assert.deepEqual(badanMasuk(null), {});
    assert.deepEqual(badanMasuk(undefined), {});
    assert.equal(adalahBadanBerlokasi({}), false);
  });

  it('badan hasil tidak membawa bidang lain (parameter tambahan ditolak server)', () => {
    const badan = badanMasuk({ latitude: 1, longitude: 2, accuracy: 3, altitude: 4, speed: 5, heading: 6 });
    assert.deepEqual(Object.keys(badan).sort(), ['akurasi', 'bujur', 'lintang']);
  });
});

describe('label baku', () => {
  it('lokasi dalam bahasa baku tanpa koordinat atau jarak', () => {
    assert.equal(labelLokasi('DALAM'), 'Dalam radius sekolah');
    assert.equal(labelLokasi('LUAR'), 'Di luar radius sekolah');
    assert.equal(labelLokasi('TIDAK_AKURAT'), 'Lokasi kurang akurat');
    assert.equal(labelLokasi('TIDAK_ADA'), 'Lokasi tidak tersedia');
    assert.equal(labelLokasi('ASING'), 'Lokasi tidak tersedia');
    assert.equal(labelLokasi(null), null);
    assert.equal(labelLokasi(undefined), null);
  });

  it('status, tanda, dan warna memakai token tema yang sudah ada', () => {
    assert.equal(labelStatus('BELUM_PRESENSI'), 'Belum presensi');
    assert.equal(labelStatus('TERLAMBAT'), 'Terlambat');
    assert.equal(labelStatus(null), null);
    assert.equal(labelTanda('PERANGKAT_BARU'), 'Perangkat baru');
    assert.equal(labelTanda('DI_LUAR_JAM'), 'Di luar jam');
    assert.equal(labelTanda(''), null);
    assert.deepEqual(['HADIR', 'TERLAMBAT', 'IZIN', 'SAKIT', 'BELUM_PRESENSI', 'LIBUR', 'ASING'].map(warnaStatus),
      ['success', 'warning', 'info', 'info', 'grey', 'grey', 'grey']);
  });
});

describe('tanda TIDAK_ADA bukan tanda', () => {
  it('presensi hasil koreksi: tanda TIDAK_ADA tidak ditulis, lokasi tidak tersedia tetap', () => {
    assert.equal(labelTanda('TIDAK_ADA'), null);
    assert.equal(labelTanda(' TIDAK_ADA '), null);
    assert.deepEqual(daftarTanda(['TIDAK_ADA']), []);
    assert.deepEqual(daftarTanda(['TIDAK_ADA', 'PERANGKAT_BARU']), ['Perangkat baru']);
    assert.deepEqual(daftarTanda(undefined), []);
    const t = barisTampilan({ status: 'HADIR', hasil_lokasi: 'TIDAK_ADA', tanda: ['TIDAK_ADA'], sumber: 'KOREKSI' }, WIB);
    assert.equal(t.lokasi, 'Lokasi tidak tersedia');
    assert.deepEqual(t.tanda, []);
    assert.equal([t.lokasi, ...t.tanda].filter(Boolean).join(', '), 'Lokasi tidak tersedia');
  });
});

describe('kendali menurut keadaan', () => {
  const tombol = (data) => kendaliHariIni(data).tombol;
  it('hanya BISA_MASUK membuka Masuk dan hanya SUDAH_MASUK membuka Pulang', () => {
    assert.equal(tombol({ keadaan: 'BISA_MASUK', status: null }), 'MASUK');
    assert.equal(tombol({ keadaan: 'SUDAH_MASUK', status: 'HADIR' }), 'PULANG');
    assert.equal(tombol({ keadaan: 'SUDAH_MASUK', status: 'TERLAMBAT' }), 'PULANG');
    for (const keadaan of ['LIBUR', 'SELESAI', 'IZIN', 'SAKIT', 'ASING', undefined]) {
      assert.equal(tombol({ keadaan }), null, String(keadaan));
    }
    assert.equal(tombol(null), null);
  });

  it('SUDAH_MASUK dengan izin atau sakit disetujui sesudah masuk tetap menyediakan Pulang dan menjelaskannya', () => {
    const izin = kendaliHariIni({ keadaan: 'SUDAH_MASUK', status: 'IZIN' });
    const sakit = kendaliHariIni({ keadaan: 'SUDAH_MASUK', status: 'SAKIT' });
    assert.equal(izin.tombol, 'PULANG');
    assert.match(izin.keterangan, /izin/i);
    assert.match(sakit.keterangan, /sakit/i);
    assert.doesNotMatch(kendaliHariIni({ keadaan: 'SUDAH_MASUK', status: 'HADIR' }).keterangan, /disetujui/);
  });

  it('teks tanpa kata "Anda" dan tanpa em dash', () => {
    for (const keadaan of ['LIBUR', 'BISA_MASUK', 'SUDAH_MASUK', 'SELESAI', 'IZIN', 'SAKIT', 'ASING']) {
      const { judul, keterangan } = kendaliHariIni({ keadaan, status: 'IZIN' });
      assert.doesNotMatch(`${judul} ${keterangan}`, /\banda\b|—/i, keadaan);
    }
  });
});

describe('waktu zona sekolah', () => {
  it('timestamp UTC tampil di zona sekolah, bukan zona proses', () => {
    assert.equal(jamDiZona('2026-12-12T00:05:00Z', 'Asia/Jakarta'), '07:05');
    assert.equal(jamDiZona('2026-12-12T00:05:00Z', 'Asia/Makassar'), '08:05');
    assert.equal(jamDiZona('2026-12-12T00:05:00Z', 'Asia/Jayapura'), '09:05');
    assert.equal(jamDiZona('2026-12-11T17:00:00Z', 'Asia/Jakarta'), '00:00');
    assert.equal(jamDiZona(null, WIB), null);
    assert.equal(jamDiZona('bukan waktu', WIB), null);
  });

  it('tanggal dari timestamp mengikuti zona sekolah (tengah malam WIB sudah hari berikutnya)', () => {
    assert.equal(tanggalDiZona('2026-12-11T17:30:00Z', 'Asia/Jakarta'), '2026-12-12');
    assert.equal(tanggalDiZona('2026-12-11T17:30:00Z', 'Pacific/Kiritimati'), '2026-12-12');
    assert.equal(tanggalDiZona('2026-12-11T09:30:00Z', 'Asia/Jakarta'), '2026-12-11');
  });

  it('jam sekarang di layar mengikuti zona sekolah', () => {
    assert.equal(jamSekarangDiZona(WIB, SEKARANG), '10:00:00');
    assert.equal(jamSekarangDiZona('Asia/Jayapura', SEKARANG), '12:00:00');
  });

  it('jam rencana dari server dipangkas ke HH:mm', () => {
    assert.equal(jamRencana('07:00:00'), '07:00');
    assert.equal(jamRencana('15:30'), '15:30');
    assert.equal(jamRencana('7:00'), null);
    assert.equal(jamRencana(null), null);
  });

  it('jam lokal sekolah menjadi timestamp dengan offset zona', () => {
    assert.deepEqual(waktuKeIso('2026-12-12', '07:05', 'Asia/Jakarta'), { iso: '2026-12-12T07:05:00+07:00', ms: Date.UTC(2026, 11, 12, 0, 5) });
    assert.equal(waktuKeIso('2026-12-12', '07:05', 'Asia/Makassar').iso, '2026-12-12T07:05:00+08:00');
    assert.equal(waktuKeIso('2026-12-12', '07:05', 'Asia/Jayapura').iso, '2026-12-12T07:05:00+09:00');
    assert.equal(waktuKeIso('2026-12-12', '00:00', 'Asia/Jakarta').ms, Date.UTC(2026, 11, 11, 17, 0));
    assert.equal(waktuKeIso('2026-12-12', '23:59', 'Pacific/Kiritimati').iso, '2026-12-12T23:59:00+14:00');
    assert.equal(waktuKeIso('2026-12-12', '12:00', 'UTC').iso, '2026-12-12T12:00:00+00:00');
    assert.equal(waktuKeIso('2026-02-30', '07:00', WIB), null);
    assert.equal(waktuKeIso('2026-12-12', '25:00', WIB), null);
    assert.equal(waktuKeIso('2026-12-12', '7:00', WIB), null);
  });

  it('offset zona yang berpindah waktu musim panas dihitung pada tanggalnya; jam yang tidak ada ditolak', () => {
    assert.equal(waktuKeIso('2026-07-01', '12:00', 'America/New_York').iso, '2026-07-01T12:00:00-04:00');
    assert.equal(waktuKeIso('2026-12-01', '12:00', 'America/New_York').iso, '2026-12-01T12:00:00-05:00');
    // 8 Mar 2026 02:30 tidak ada di New York (maju 02:00 ke 03:00).
    assert.equal(waktuKeIso('2026-03-08', '02:30', 'America/New_York'), null);
    assert.equal(offsetMenit('Asia/Jakarta', Date.UTC(2026, 0, 1)), 420);
  });

  it('hasil memenuhi pola ISO server (detik dan offset)', () => {
    const polaServer = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
    assert.match(waktuKeIso('2026-12-12', '07:05', 'Asia/Jakarta').iso, polaServer);
    assert.match(waktuKeIso('2026-12-12', '07:05', 'UTC').iso, polaServer);
  });
});

describe('validasi alasan koreksi', () => {
  it('5 sampai 1000 karakter setelah pangkas, dihitung per karakter', () => {
    assert.match(validasiAlasan('').galat, /wajib/);
    assert.match(validasiAlasan('    ').galat, /wajib/);
    assert.match(validasiAlasan('abcd').galat, /minimal 5/);
    assert.match(validasiAlasan('  abcd  ').galat, /minimal 5/);
    assert.equal(validasiAlasan('abcde').galat, null);
    assert.equal(validasiAlasan('  abcde  ').alasan, 'abcde');
    assert.equal(validasiAlasan('a'.repeat(1000)).galat, null);
    assert.match(validasiAlasan('a'.repeat(1001)).galat, /maksimal 1000/);
    // satu emoji = satu karakter (dua unit UTF-16)
    assert.equal(validasiAlasan('😀'.repeat(5)).jumlah, 5);
    assert.equal(validasiAlasan('😀'.repeat(5)).galat, null);
    assert.equal(validasiAlasan('😀'.repeat(1000)).galat, null);
  });
});

describe('validasi koreksi', () => {
  const dasar = { pegawaiId: 7, tanggal: '2026-12-11', masuk: '07:10', pulang: '15:05', alasan: 'Lupa menekan Masuk' };

  it('isian sah menghasilkan badan dengan offset zona sekolah, tanpa bidang lain', () => {
    const { galat, badan } = validasiKoreksi(dasar, WIB, SEKARANG);
    assert.deepEqual(galat, {});
    assert.deepEqual(badan, {
      pegawai_id: 7, tanggal: '2026-12-11', masuk_at: '2026-12-11T07:10:00+07:00', pulang_at: '2026-12-11T15:05:00+07:00',
      alasan: 'Lupa menekan Masuk',
    });
  });

  it('jam pulang opsional: tanpa pulang tidak ada kunci pulang_at', () => {
    const { badan } = validasiKoreksi({ ...dasar, pulang: '' }, WIB, SEKARANG);
    assert.equal(Object.hasOwn(badan, 'pulang_at'), false);
  });

  it('jam masuk wajib dan harus sah', () => {
    assert.match(validasiKoreksi({ ...dasar, masuk: '' }, WIB, SEKARANG).galat.masuk, /wajib/);
    assert.match(validasiKoreksi({ ...dasar, masuk: '7:1' }, WIB, SEKARANG).galat.masuk, /tidak sah/);
  });

  it('urutan: pulang harus sesudah masuk (sama atau lebih awal ditolak)', () => {
    assert.match(validasiKoreksi({ ...dasar, pulang: '07:10' }, WIB, SEKARANG).galat.pulang, /sesudah/);
    assert.match(validasiKoreksi({ ...dasar, pulang: '06:00' }, WIB, SEKARANG).galat.pulang, /sesudah/);
    assert.deepEqual(validasiKoreksi({ ...dasar, pulang: '07:11' }, WIB, SEKARANG).galat, {});
  });

  it('tidak melewati waktu sekarang dan tidak melewati hari ini', () => {
    // sekarang 12 Des 10:00 WIB
    const hariIni = { ...dasar, tanggal: '2026-12-12', masuk: '07:00', pulang: '09:00' };
    assert.deepEqual(validasiKoreksi(hariIni, WIB, SEKARANG).galat, {});
    assert.match(validasiKoreksi({ ...hariIni, pulang: '10:01' }, WIB, SEKARANG).galat.pulang, /sekarang/);
    assert.match(validasiKoreksi({ ...hariIni, masuk: '10:01', pulang: '' }, WIB, SEKARANG).galat.masuk, /sekarang/);
    assert.deepEqual(validasiKoreksi({ ...hariIni, pulang: '10:00' }, WIB, SEKARANG).galat, {});
    assert.match(validasiKoreksi({ ...dasar, tanggal: '2026-12-13' }, WIB, SEKARANG).galat.tanggal, /hari ini/);
    assert.match(validasiKoreksi({ ...dasar, tanggal: '' }, WIB, SEKARANG).galat.tanggal, /wajib/);
    assert.match(validasiKoreksi({ ...dasar, tanggal: '2026-02-30' }, WIB, SEKARANG).galat.tanggal, /tidak sah/);
  });

  it('batas "hari ini" memakai zona sekolah, bukan zona peramban', () => {
    // 11 Des 18:00 UTC = 12 Des 01:00 WIB, tetapi masih 11 Des di UTC-5.
    const dekatTengahMalam = new Date('2026-12-11T18:00:00Z');
    assert.deepEqual(validasiKoreksi({ ...dasar, tanggal: '2026-12-12', masuk: '00:30', pulang: '' }, WIB, dekatTengahMalam).galat, {});
    assert.match(validasiKoreksi({ ...dasar, tanggal: '2026-12-12', masuk: '00:30', pulang: '' }, 'America/New_York', dekatTengahMalam).galat.tanggal, /hari ini/);
  });

  it('alasan dan pegawai ikut diperiksa; badan hanya bila semua sah', () => {
    const hasil = validasiKoreksi({ ...dasar, alasan: 'abc', pegawaiId: undefined }, WIB, SEKARANG);
    assert.equal(hasil.badan, null);
    assert.match(hasil.galat.alasan, /minimal/);
    assert.ok(hasil.galat.pegawai);
  });

  it('alasan dipangkas pada badan', () => {
    assert.equal(validasiKoreksi({ ...dasar, alasan: '   salah catat   ' }, WIB, SEKARANG).badan.alasan, 'salah catat');
  });
});

describe('rentang riwayat pegawai', () => {
  it('maksimum 93 hari inklusif', () => {
    assert.equal(HARI_RIWAYAT_MAKS, 93);
    assert.equal(validasiRentang('2026-09-01', '2026-12-02').galat, null); // 93 hari
    assert.match(validasiRentang('2026-09-01', '2026-12-03').galat, /93/); // 94 hari
    assert.equal(validasiRentang('2026-12-12', '2026-12-12').galat, null);
    assert.match(validasiRentang('2026-12-12', '2026-12-11').galat, /sebelum/);
    assert.ok(validasiRentang('', '2026-12-11').galat);
    assert.ok(validasiRentang('2026-02-30', '2026-12-11').galat);
  });

  it('rentang bawaan 31 hari sampai hari ini dan lolos validasi', () => {
    const { dari, sampai } = rentangBawaanRiwayat('2026-12-12');
    assert.deepEqual({ dari, sampai }, { dari: '2026-11-12', sampai: '2026-12-12' });
    assert.equal(validasiRentang(dari, sampai).galat, null);
  });
});

describe('tampilan baris dan rekap', () => {
  it('baris riwayat: jam di zona sekolah, penanda dikoreksi, tanpa koordinat', () => {
    const baris = barisTampilan({
      status: 'TERLAMBAT', masuk_at: '2026-12-11T01:20:00Z', pulang_at: '2026-12-11T08:05:00Z', terlambat_menit: 80,
      hasil_lokasi: 'LUAR', jarak_m: 4100, akurasi_m: 20, tanda: ['PERANGKAT_BARU'], sumber: 'APLIKASI',
      koreksi: { alasan: 'Salah catat', dikoreksi_pada: '2026-12-11T09:00:00Z' },
    }, WIB);
    assert.deepEqual(baris, {
      status: 'TERLAMBAT', labelStatus: 'Terlambat', masuk: '08:20', pulang: '15:05', terlambat: '1 jam 20 menit',
      lokasi: 'Di luar radius sekolah', tanda: ['Perangkat baru'], dikoreksi: true,
    });
    assert.doesNotMatch(JSON.stringify(baris), /4100|jarak/);
    assert.equal(barisTampilan({ sumber: 'KOREKSI' }, WIB).dikoreksi, true);
    assert.equal(barisTampilan({ sumber: 'APLIKASI' }, WIB).dikoreksi, false);
  });

  it('teks keterlambatan', () => {
    assert.deepEqual([null, 0, 5, 59, 60, 61, 120].map(teksTerlambat), ['-', '-', '5 menit', '59 menit', '1 jam', '1 jam 1 menit', '2 jam']);
  });

  const daftar = [
    { pegawai_id: 1, nama: 'Ayu Lestari', kategori: 'Guru', status: 'HADIR' },
    { pegawai_id: 2, nama: 'Budi Santoso', kategori: 'Staf', status: 'TERLAMBAT' },
    { pegawai_id: 3, nama: 'Ayunda Putri', kategori: 'Guru', status: 'BELUM_PRESENSI' },
    { pegawai_id: 4, nama: 'Éka Wijaya', kategori: 'Staf', status: 'LIBUR' },
  ];

  it('saringan kategori, status, dan nama; urutan server dipertahankan', () => {
    assert.deepEqual(saringRekap(daftar, {}).map((b) => b.pegawai_id), [1, 2, 3, 4]);
    assert.deepEqual(saringRekap(daftar, { kategori: 'Guru' }).map((b) => b.pegawai_id), [1, 3]);
    assert.deepEqual(saringRekap(daftar, { status: 'TERLAMBAT' }).map((b) => b.pegawai_id), [2]);
    assert.deepEqual(saringRekap(daftar, { cari: ' ayu ' }).map((b) => b.pegawai_id), [1, 3]);
    assert.deepEqual(saringRekap(daftar, { cari: 'eka' }).map((b) => b.pegawai_id), [4]);
    assert.deepEqual(saringRekap(daftar, { kategori: 'Guru', cari: 'ayunda' }).map((b) => b.pegawai_id), [3]);
    assert.deepEqual(saringRekap(null, { cari: 'x' }), []);
    assert.deepEqual(daftarKategori(daftar), ['Guru', 'Staf']);
  });

  it('ringkasan KPI: kunci yang hilang menjadi nol', () => {
    const kpi = nilaiRingkasan({ total: 4, HADIR: 1, TERLAMBAT: 1 });
    assert.deepEqual(kpi.map((k) => k.nilai), [4, 1, 1, 0, 0, 0, 0]);
    assert.deepEqual(kpi.map((k) => k.kunci), ['total', 'HADIR', 'TERLAMBAT', 'IZIN', 'SAKIT', 'BELUM_PRESENSI', 'LIBUR']);
  });

  it('tanggal pendek', () => {
    assert.equal(tanggalPendek('2026-12-03'), '3 Des');
    assert.equal(tanggalPendek('rusak'), 'rusak');
  });
});

describe('Retry-After', () => {
  it('bilangan detik, dibatasi 1 sampai 300 detik', () => {
    assert.equal(jedaDariRetryAfter({ 'retry-after': '7' }), 7000);
    assert.equal(jedaDariRetryAfter({ 'Retry-After': '0' }), 1000);
    assert.equal(jedaDariRetryAfter({ 'retry-after': '99999' }), 300000);
    assert.equal(jedaDariRetryAfter({ 'retry-after': 12 }), 12000);
  });

  it('tanggal HTTP dan header objek ala axios', () => {
    const sekarang = Date.parse('2026-12-12T03:00:00Z');
    assert.equal(jedaDariRetryAfter({ 'retry-after': 'Sat, 12 Dec 2026 03:00:30 GMT' }, sekarang), 30000);
    assert.equal(jedaDariRetryAfter({ get: (n) => (n === 'retry-after' ? '9' : null) }), 9000);
  });

  it('tidak ada atau tidak terbaca memakai jeda bawaan', () => {
    assert.equal(jedaDariRetryAfter(undefined), JEDA_BAWAAN_DETIK * 1000);
    assert.equal(jedaDariRetryAfter({}), JEDA_BAWAAN_DETIK * 1000);
    assert.equal(jedaDariRetryAfter({ 'retry-after': 'segera' }), JEDA_BAWAAN_DETIK * 1000);
    assert.equal(jedaDariRetryAfter({ 'retry-after': '' }), JEDA_BAWAAN_DETIK * 1000);
  });
});

describe('konstanta', () => {
  it('batas akurasi buruk 100 m', () => assert.equal(BATAS_AKURASI_BURUK_M, 100));
});

describe('tombol Pulang menurut server', () => {
  const data = (lain = {}) => ({
    tanggal: '2026-12-16', zona: WIB, keadaan: 'SUDAH_MASUK', status: 'HADIR', jam_pulang: '15:00:00', ...lain,
  });
  const pukul = (jam) => ({ waktu_server: `2026-12-16T${jam}+07:00` });

  it('boleh_pulang dari server dipakai apa adanya, tidak dihitung ulang', () => {
    assert.equal(aturanPulang(data({ boleh_pulang: true, ...pukul('10:00:00') })).boleh, true);
    assert.equal(aturanPulang(data({ boleh_pulang: false, ...pukul('17:00:00') })).boleh, false);
    assert.equal(aturanPulang(data({ boleh_pulang: false, jam_pulang: null })).boleh, false);
  });

  it('sisa waktu satu pemuatan ulang hanya selagi terkunci dan jamnya di depan menurut server', () => {
    assert.equal(aturanPulang(data({ boleh_pulang: false, ...pukul('14:59:00') })).tungguMs, 60000);
    assert.equal(aturanPulang(data({ boleh_pulang: false, ...pukul('15:00:00') })).tungguMs, null);
    assert.equal(aturanPulang(data({ boleh_pulang: true, ...pukul('14:00:00') })).tungguMs, null);
    assert.equal(aturanPulang(data({ boleh_pulang: false })).tungguMs, null, 'tanpa waktu server tidak ditebak');
    assert.equal(aturanPulang(data({ boleh_pulang: false, keadaan: 'SELESAI', ...pukul('14:00:00') })).tungguMs, null);
  });

  it('server tanpa boleh_pulang: jam_pulang dibandingkan waktu server di zona sekolah', () => {
    assert.equal(aturanPulang(data(pukul('14:59:59'))).boleh, false);
    assert.equal(aturanPulang(data(pukul('15:00:00'))).boleh, true);
    // 15:00 WITA = 07:00 UTC.
    const wita = data({ zona: 'Asia/Makassar', waktu_server: '2026-12-16T07:00:00Z' });
    assert.equal(aturanPulang(wita).boleh, true);
    assert.equal(aturanPulang({ ...wita, waktu_server: '2026-12-16T06:59:00Z' }).boleh, false);
    assert.equal(aturanPulang(data({ status: 'IZIN', ...pukul('09:00:00') })).boleh, true, 'izin sesudah masuk tidak menahan');
  });

  it('tanpa waktu server, tanpa jam pulang, atau waktu tanpa zona: tombol seperti sebelumnya', () => {
    assert.equal(aturanPulang(data()).boleh, true);
    assert.equal(aturanPulang(data({ jam_pulang: null, ...pukul('07:00:00') })).boleh, true);
    assert.equal(aturanPulang(data({ waktu_server: '2026-12-16T09:00:00' })).boleh, true);
  });

  it('kalimat di bawah tombol mengikuti keadaan tombol', () => {
    assert.equal(catatanPulang(data(pukul('09:00:00')), '.'), 'Presensi pulang dibuka pukul 15.00.');
    assert.equal(catatanPulang(data(pukul('15:30:00')), '.'), 'Presensi pulang sudah dibuka sejak pukul 15.00.');
    assert.equal(catatanPulang(data({ boleh_pulang: false, ...pukul('16:00:00') }), '.'), 'Presensi pulang belum dibuka.');
    assert.equal(catatanPulang(data({ boleh_pulang: true, ...pukul('09:00:00') }), '.'), null);
    assert.equal(catatanPulang(data({ boleh_pulang: false }), ':'), 'Presensi pulang dibuka pukul 15:00.');
    assert.equal(catatanPulang(data(), '.'), null);
  });
});

describe('tombol Pulang: detik jam pulang dan zona sekolah', () => {
  const data = (lain = {}) => ({ tanggal: '2026-12-16', keadaan: 'SUDAH_MASUK', status: 'HADIR', jam_pulang: '15:00:30', zona: WIB, ...lain });

  it('detik jam_pulang dipertahankan; tampilan tetap jam dan menit', () => {
    const pada = (jam, lain) => aturanPulang(data({ waktu_server: `2026-12-16T${jam}+07:00`, ...lain }));
    assert.equal(pada('15:00:29').boleh, false);
    assert.equal(pada('15:00:30').boleh, true);
    assert.equal(pada('14:59:00', { boleh_pulang: false }).tungguMs, 90000);
    assert.equal(pada('15:00:01', { boleh_pulang: false }).tungguMs, 29000);
    assert.equal(catatanPulang(data({ waktu_server: '2026-12-16T09:00:00+07:00' }), '.'), 'Presensi pulang dibuka pukul 15.00.');
  });

  it('tanpa data.zona dipakai zona sekolah dari token, baru Asia/Jakarta', () => {
    const tanpaZona = data({ zona: undefined, jam_pulang: '15:00:00', waktu_server: '2026-12-16T06:00:00Z' }); // 15.00 WIT
    assert.equal(aturanPulang(tanpaZona, 'Asia/Jayapura').boleh, true);
    assert.equal(aturanPulang(tanpaZona).boleh, false);
    assert.equal(aturanPulang({ ...tanpaZona, zona: WIB }, 'Asia/Jayapura').boleh, false, 'data.zona didahulukan');
    assert.equal(catatanPulang(tanpaZona, '.', 'Asia/Jayapura'), 'Presensi pulang sudah dibuka sejak pukul 15.00.');
  });

  it('izin atau sakit yang sudah boleh pulang memakai kalimat layar sendiri', () => {
    assert.equal(catatanPulang(data({ status: 'IZIN', boleh_pulang: true, waktu_server: '2026-12-16T16:00:00+07:00' }), '.'), null);
  });
});

describe('jam buka Masuk', () => {
  const data = (lain = {}) => ({
    tanggal: '2026-12-16', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', boleh_masuk: false, masuk_dibuka_pukul: '06:00',
    waktu_server: '2026-12-16T05:59:00+07:00', ...lain,
  });

  it('hanya boleh_masuk false yang mengunci; tanpa bidang (server lama) dianggap boleh', () => {
    assert.equal(aturanMasuk(data()).boleh, false);
    for (const isi of [data({ boleh_masuk: true }), data({ boleh_masuk: undefined }), {}, undefined]) {
      assert.equal(aturanMasuk(isi).boleh, true);
      assert.equal(catatanMasuk(isi), null);
    }
  });

  it('sisa waktu dari waktu server di zona sekolah; tidak ditebak tanpa bahan', () => {
    assert.equal(aturanMasuk(data()).tungguMs, 60000);
    assert.equal(aturanMasuk(data({ zona: undefined, waktu_server: '2026-12-15T20:59:00Z' }), 'Asia/Jayapura').tungguMs, 60000);
    for (const lain of [{ waktu_server: undefined }, { masuk_dibuka_pukul: null }, { keadaan: 'LIBUR' },
      { waktu_server: '2026-12-16T06:00:00+07:00' }, { boleh_masuk: true }]) {
      assert.equal(aturanMasuk(data(lain)).tungguMs, null, JSON.stringify(lain));
    }
  });

  it('kalimat: HH.mm; tanpa jam atau jam sudah lewat cukup "belum dibuka"', () => {
    assert.equal(catatanMasuk(data()), 'Presensi masuk dibuka pukul 06.00.');
    assert.equal(catatanMasuk(data({ waktu_server: undefined })), 'Presensi masuk dibuka pukul 06.00.');
    assert.equal(catatanMasuk(data({ masuk_dibuka_pukul: null })), 'Presensi masuk belum dibuka.');
    assert.equal(catatanMasuk(data({ waktu_server: '2026-12-16T06:00:01+07:00' })), 'Presensi masuk belum dibuka.');
  });
});
