import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_TANGGAL, HARI_RENTANG_MAKS, KELAS_KOSONG, MAKS_PERLU_PERHATIAN, NAMA_MURID_KOSONG, PESAN_TANGGAL, STATUS_MURID,
  adalahStatusTindakLanjut, badanTindakLanjut, formatPersen, kumpulCaraHitung, keadaanBlok, keteranganJumlah, labelHari,
  labelKodeCatatan, labelPekanEfektif, labelSemester, labelStatusTindakLanjut, metaKartu, namaGelombang, namaPeriode, paramPerhatian,
  pesanRentang, pesanTanggal, pilihanCatatan, rentangUntukKirim, ringkasTren, selesaikanWarna, semesterBelumDiatur, susunDaftarPerhatian,
  susunKehadiranHariIni, susunPerKelas, susunPerluPerhatian, susunPmb, susunRiwayat, susunTren, tanggalDariWaktu, teksDiperbarui,
} from './aturanKepalaSekolah.js';

const HARI_INI = '2026-12-17';

describe('validasi tanggal', () => {
  it('menerima tanggal sah di dalam jendela dan tidak sesudah hari ini', () => {
    assert.equal(pesanTanggal('2026-12-17', HARI_INI), null);
    assert.equal(pesanTanggal('2000-01-01', HARI_INI), null);
    assert.equal(pesanTanggal('2026-12-16', HARI_INI), null);
  });

  it('menolak kosong, bentuk salah, tanggal tak ada di kalender', () => {
    assert.equal(pesanTanggal(null, HARI_INI), PESAN_TANGGAL.kosong);
    assert.equal(pesanTanggal('', HARI_INI), PESAN_TANGGAL.kosong);
    assert.equal(pesanTanggal('17/12/2026', HARI_INI), PESAN_TANGGAL.tidakSah);
    assert.equal(pesanTanggal('2026-02-30', HARI_INI), PESAN_TANGGAL.tidakSah);
  });

  it('menolak di luar 2000-01-01 sampai 2100-12-31 dan sesudah hari ini', () => {
    assert.equal(pesanTanggal('1999-12-31', HARI_INI), PESAN_TANGGAL.luarJendela);
    assert.equal(pesanTanggal('0001-01-01', HARI_INI), PESAN_TANGGAL.luarJendela);
    assert.equal(pesanTanggal('9999-12-31', '9999-12-31'), PESAN_TANGGAL.luarJendela);
    assert.equal(pesanTanggal('2101-01-01', '2101-06-01'), PESAN_TANGGAL.luarJendela);
    assert.equal(pesanTanggal('2026-12-18', HARI_INI), PESAN_TANGGAL.depan);
    assert.equal(BATAS_TANGGAL.min, '2000-01-01');
    assert.equal(BATAS_TANGGAL.maks, '2100-12-31');
  });
});

describe('validasi rentang', () => {
  it('kosong keduanya sah; satu saja tidak sah', () => {
    assert.equal(pesanRentang({}, HARI_INI), null);
    assert.equal(pesanRentang({ dari: null, sampai: '' }, HARI_INI), null);
    assert.equal(pesanRentang({ dari: '2026-12-01' }, HARI_INI), PESAN_TANGGAL.separuh);
    assert.equal(pesanRentang({ sampai: '2026-12-01' }, HARI_INI), PESAN_TANGGAL.separuh);
  });

  it('menolak rentang terbalik dan melewati hari ini', () => {
    assert.equal(pesanRentang({ dari: '2026-12-10', sampai: '2026-12-01' }, HARI_INI), PESAN_TANGGAL.terbalik);
    assert.equal(pesanRentang({ dari: '2026-12-10', sampai: '2026-12-18' }, HARI_INI), PESAN_TANGGAL.depan);
  });

  it('batas 400 hari dihitung inklusif: 400 sah, 401 ditolak', () => {
    assert.equal(HARI_RENTANG_MAKS, 400);
    // 2025-11-13 sampai 2026-12-17 = 400 hari inklusif.
    assert.equal(pesanRentang({ dari: '2025-11-13', sampai: '2026-12-17' }, HARI_INI), null);
    assert.equal(pesanRentang({ dari: '2025-11-12', sampai: '2026-12-17' }, HARI_INI), PESAN_TANGGAL.terlaluPanjang);
  });

  it('rentangUntukKirim tidak pernah mengirim separuh atau rentang tidak sah', () => {
    assert.deepEqual(rentangUntukKirim({ dari: '2026-12-01', sampai: '2026-12-10' }, HARI_INI), { dari: '2026-12-01', sampai: '2026-12-10' });
    assert.equal(rentangUntukKirim({ dari: '2026-12-01' }, HARI_INI), null);
    assert.equal(rentangUntukKirim({ dari: '2026-12-10', sampai: '2026-12-01' }, HARI_INI), null);
    assert.equal(rentangUntukKirim({}, HARI_INI), null);
  });
});

describe('parameter daftar perlu perhatian', () => {
  it('bawaan: beruntun, limit 25, halaman 1, tanpa rentang', () => {
    assert.deepEqual(paramPerhatian({}), { jenis: 'beruntun', limit: 25, halaman: 1 });
  });

  it('jenis tak dikenal menjadi beruntun; limit dan halaman dirapikan', () => {
    assert.equal(paramPerhatian({ jenis: 'peringkat' }).jenis, 'beruntun');
    assert.equal(paramPerhatian({ limit: 500 }).limit, 100);
    assert.equal(paramPerhatian({ limit: 0 }).limit, 25);
    assert.equal(paramPerhatian({ halaman: 0 }).halaman, 1);
    assert.equal(paramPerhatian({ halaman: 5000 }).halaman, 1000);
    assert.equal(paramPerhatian({ halaman: '3' }).halaman, 3);
  });

  it('dari dan sampai hanya berpasangan', () => {
    assert.deepEqual(paramPerhatian({ jenis: 'tinggi', dari: '2026-12-01', sampai: '2026-12-10' }), {
      jenis: 'tinggi', limit: 25, halaman: 1, dari: '2026-12-01', sampai: '2026-12-10',
    });
    const separuh = paramPerhatian({ dari: '2026-12-01' });
    assert.equal('dari' in separuh, false);
    assert.equal('sampai' in separuh, false);
  });
});

describe('label tindak lanjut baku', () => {
  it('empat status', () => {
    assert.equal(labelStatusTindakLanjut('BELUM'), 'Belum ditindaklanjuti');
    assert.equal(labelStatusTindakLanjut('DITERUSKAN_WALI_KELAS'), 'Diteruskan ke wali kelas');
    assert.equal(labelStatusTindakLanjut('DITERUSKAN_BK'), 'Diteruskan ke BK');
    assert.equal(labelStatusTindakLanjut('SELESAI'), 'Selesai');
  });

  it('kosong menjadi belum; kode asing tampil sebagai kodenya', () => {
    assert.equal(labelStatusTindakLanjut(null), 'Belum ditindaklanjuti');
    assert.equal(labelStatusTindakLanjut(undefined), 'Belum ditindaklanjuti');
    assert.equal(labelStatusTindakLanjut('DITUNDA'), 'DITUNDA');
    assert.equal(adalahStatusTindakLanjut('SELESAI'), true);
    assert.equal(adalahStatusTindakLanjut('DITUNDA'), false);
  });

  it('kode catatan baku punya label; kode asing tampil sebagai kodenya; kosong null', () => {
    assert.equal(labelKodeCatatan('HUBUNGI_WALI'), 'Hubungi wali');
    assert.equal(labelKodeCatatan('KUNJUNGAN_RUMAH'), 'Kunjungan rumah');
    assert.equal(labelKodeCatatan('PANTAU_LANJUT'), 'Pantau lanjut');
    assert.equal(labelKodeCatatan('SELESAI_TANPA_TINDAKAN'), 'Selesai tanpa tindakan');
    assert.equal(labelKodeCatatan('KODE_BARU'), 'KODE_BARU');
    assert.equal(labelKodeCatatan(null), null);
    assert.equal(labelKodeCatatan(''), null);
    // Kunci prototipe bukan kode.
    assert.equal(labelKodeCatatan('constructor'), 'constructor');
  });

  it('pilihan catatan hanya dari daftar server, tanpa duplikat dan tanpa nilai bukan teks', () => {
    assert.deepEqual(pilihanCatatan(['HUBUNGI_WALI', 'HUBUNGI_WALI', 'X', 7, null, '']), [
      { kode: 'HUBUNGI_WALI', label: 'Hubungi wali' },
      { kode: 'X', label: 'X' },
    ]);
    assert.deepEqual(pilihanCatatan([{ kode: 'PANTAU_LANJUT' }]), [{ kode: 'PANTAU_LANJUT', label: 'Pantau lanjut' }]);
    assert.deepEqual(pilihanCatatan(undefined), []);
    assert.deepEqual(pilihanCatatan('HUBUNGI_WALI'), []);
  });
});

describe('badan POST tindak lanjut', () => {
  const kode = ['HUBUNGI_WALI', 'PANTAU_LANJUT'];

  it('status wajib salah satu dari empat', () => {
    assert.equal(badanTindakLanjut({ status: '' }, kode), null);
    assert.equal(badanTindakLanjut({ status: 'DITUNDA' }, kode), null);
    assert.deepEqual(badanTindakLanjut({ status: 'SELESAI' }, kode), { status: 'SELESAI' });
  });

  it('catatan kosong tidak dikirim; catatan baku dikirim', () => {
    assert.deepEqual(badanTindakLanjut({ status: 'DITERUSKAN_BK', catatan: '' }, kode), { status: 'DITERUSKAN_BK' });
    assert.deepEqual(badanTindakLanjut({ status: 'DITERUSKAN_BK', catatan: 'HUBUNGI_WALI' }, kode), {
      status: 'DITERUSKAN_BK', catatan: 'HUBUNGI_WALI',
    });
  });

  it('teks bebas atau kode di luar daftar server tidak pernah dikirim', () => {
    assert.deepEqual(badanTindakLanjut({ status: 'BELUM', catatan: 'Anak sakit demam' }, kode), { status: 'BELUM' });
    assert.deepEqual(badanTindakLanjut({ status: 'BELUM', catatan: 'KUNJUNGAN_RUMAH' }, kode), { status: 'BELUM' });
    assert.deepEqual(badanTindakLanjut({ status: 'BELUM', catatan: 'HUBUNGI_WALI' }, undefined), { status: 'BELUM' });
  });
});

describe('daftar murid perlu perhatian', () => {
  const baris = (ubah = {}) => ({
    siswa_id: 4021, nama: 'Nama Murid', kelas_id: 12, kelas: 'X-A', jumlah: 3, hari_sekolah: null, bulan: null, persen_alpa: null,
    status_tindak_lanjut: 'BELUM', tindak_lanjut_pada: null, ...ubah,
  });

  it('menata baris beruntun dengan label baku', () => {
    const hasil = susunDaftarPerhatian({ data: [baris()], meta: { jenis: 'beruntun', halaman: 1, ada_halaman_berikutnya: false } });
    assert.equal(hasil.jenis, 'beruntun');
    assert.equal(hasil.baris.length, 1);
    assert.equal(hasil.baris[0].keteranganJumlah, '3 hari beruntun');
    assert.equal(hasil.baris[0].statusLabel, 'Belum ditindaklanjuti');
    assert.equal(hasil.baris[0].persenAlpa, null);
    assert.equal(hasil.adaHalamanBerikutnya, false);
  });

  it('absen tinggi: "n dari m hari sekolah" dan persen dari server tanpa hitung ulang', () => {
    const hasil = susunDaftarPerhatian({
      data: [baris({ jumlah: 4, hari_sekolah: 20, persen_alpa: 20, bulan: '2026-12' })],
      meta: { jenis: 'tinggi' },
    });
    assert.equal(hasil.baris[0].keteranganJumlah, '4 dari 20 hari sekolah');
    assert.equal(hasil.baris[0].persenAlpa, '20 persen');
    // Persen salah dari server tetap ditampilkan apa adanya (4 dari 20 sebenarnya 20 persen).
    const aneh = susunDaftarPerhatian({ data: [baris({ jumlah: 4, hari_sekolah: 20, persen_alpa: 33.3 })], meta: { jenis: 'tinggi' } });
    assert.equal(aneh.baris[0].persenAlpa, '33,3 persen');
    assert.equal(formatPersen(null), '-');
  });

  it('terlambat berulang memakai kata kali', () => {
    assert.equal(keteranganJumlah('terlambat', { jumlah: 5 }), '5 kali terlambat');
    assert.equal(keteranganJumlah('beruntun', { jumlah: null }), '-');
  });

  it('nama dan kelas kosong memakai cadangan; baris tanpa id murid dibuang; status asing tampil kodenya', () => {
    const hasil = susunDaftarPerhatian({
      data: [baris({ nama: '  ', kelas: null }), { nama: 'Tanpa id' }, baris({ siswa_id: 9, status_tindak_lanjut: 'DITUNDA' })],
      meta: { jenis: 'beruntun' },
    });
    assert.equal(hasil.baris.length, 2);
    assert.equal(hasil.baris[0].nama, NAMA_MURID_KOSONG);
    assert.equal(hasil.baris[0].kelas, KELAS_KOSONG);
    assert.equal(hasil.baris[1].statusLabel, 'DITUNDA');
    assert.equal(hasil.baris[1].statusWarna, 'default');
  });

  it('nama diperlakukan sebagai teks biasa (tidak diubah)', () => {
    const hasil = susunDaftarPerhatian({ data: [baris({ nama: '<img src=x onerror=alert(1)>' })], meta: { jenis: 'beruntun' } });
    assert.equal(hasil.baris[0].nama, '<img src=x onerror=alert(1)>');
  });

  it('tanggal tindak lanjut dibaca dari waktu ISO; halaman berikutnya dari server', () => {
    const hasil = susunDaftarPerhatian({
      data: [baris({ status_tindak_lanjut: 'SELESAI', tindak_lanjut_pada: '2026-12-16T05:00:00.000Z' })],
      meta: { jenis: 'beruntun', halaman: 2, ada_halaman_berikutnya: true },
    });
    assert.equal(hasil.baris[0].tanggalTindakLanjut, '2026-12-16');
    assert.equal(hasil.adaHalamanBerikutnya, true);
    assert.equal(hasil.halaman, 2);
  });

  it('jawaban kosong atau rusak menjadi daftar kosong', () => {
    assert.deepEqual(susunDaftarPerhatian(undefined).baris, []);
    assert.deepEqual(susunDaftarPerhatian({ data: 'x', meta: null }).baris, []);
  });

  it('riwayat: kode catatan baku, pilihan dari server, tanggal', () => {
    const hasil = susunRiwayat({
      data: [{ id: 1, status: 'DITERUSKAN_BK', catatan: 'HUBUNGI_WALI', created_at: '2026-12-16T05:00:00.000Z' }, { id: 2, status: 'BELUM', catatan: null, created_at: null }],
      meta: { kode_catatan: ['HUBUNGI_WALI'], ada_halaman_berikutnya: true, halaman: 1 },
    });
    assert.equal(hasil.baris[0].catatanLabel, 'Hubungi wali');
    assert.equal(hasil.baris[1].catatanLabel, null);
    assert.equal(hasil.baris[1].tanggal, null);
    assert.deepEqual(hasil.pilihanCatatan, [{ kode: 'HUBUNGI_WALI', label: 'Hubungi wali' }]);
    assert.equal(hasil.adaHalamanBerikutnya, true);
  });
});

describe('waktu pembaruan', () => {
  const waktu = '2026-12-17T01:05:00.000Z';
  it('menulis jam menurut zona sekolah dengan singkatan', () => {
    assert.equal(teksDiperbarui({ diperbarui_pada: waktu, zona: 'Asia/Jakarta' }), 'Diperbarui 08.05 WIB');
    assert.equal(teksDiperbarui({ diperbarui_pada: waktu, zona: 'Asia/Makassar' }), 'Diperbarui 09.05 WITA');
    assert.equal(teksDiperbarui({ diperbarui_pada: waktu, zona: 'Asia/Jayapura' }), 'Diperbarui 10.05 WIT');
  });
  it('tengah malam memakai 00, bukan 24', () => {
    assert.equal(teksDiperbarui({ diperbarui_pada: '2026-12-16T17:07:00.000Z', zona: 'Asia/Jakarta' }), 'Diperbarui 00.07 WIB');
  });
  it('tanpa waktu sah atau tanpa meta: null', () => {
    assert.equal(teksDiperbarui({ diperbarui_pada: 'bukan waktu' }), null);
    assert.equal(teksDiperbarui(undefined), null);
    assert.equal(tanggalDariWaktu('x'), null);
  });
  it('zona tak dikenal tetap ditulis', () => {
    assert.equal(teksDiperbarui({ diperbarui_pada: waktu, zona: 'Asia/Tokyo' }), 'Diperbarui 10.05 Asia/Tokyo');
  });
});

describe('tren kehadiran', () => {
  const hari = (tanggal, ubah = {}) => ({
    tanggal, sifat_hari: 'MASUK_KBM', hadir: 18, sakit: 1, izin: 1, alpa: 2, total: 22, ...ubah,
  });
  const libur = (tanggal) => ({
    tanggal, sifat_hari: 'LIBUR', hadir: null, sakit: null, izin: null, alpa: null, total: null,
  });

  it('hari libur menjadi titik libur dengan angka null, tidak pernah nol', () => {
    const tren = susunTren([hari('2026-12-11'), libur('2026-12-12'), libur('2026-12-13'), hari('2026-12-14')]);
    const l = tren.titik.find((t) => t.tanggal === '2026-12-12');
    assert.equal(l.libur, true);
    assert.equal(l.hadir, null);
    assert.equal(l.alpa, null);
    assert.equal(l.total, null);
    assert.equal(tren.adaData, true);
    assert.equal(tren.semuaLibur, false);
  });

  it('semua angka null tanpa sifat LIBUR tetap dianggap libur; angka nol sungguhan bukan libur', () => {
    const tren = susunTren([hari('2026-12-14', { sifat_hari: 'MASUK_NON_KBM', hadir: null, sakit: null, izin: null, alpa: null, total: null }), hari('2026-12-15', { hadir: 0, sakit: 0, izin: 0, alpa: 0, total: 0 })]);
    assert.equal(tren.titik[0].libur, true);
    assert.equal(tren.titik[1].libur, false);
    assert.equal(tren.titik[1].hadir, 0);
  });

  it('urut naik menurut tanggal, skala memakai total terbesar dari server', () => {
    const tren = susunTren([hari('2026-12-15', { total: 30 }), hari('2026-12-14', { total: 22 })]);
    assert.deepEqual(tren.titik.map((t) => t.tanggal), ['2026-12-14', '2026-12-15']);
    assert.equal(tren.totalTerbesar, 30);
  });

  it('semua libur ditandai; masukan rusak menjadi kosong', () => {
    const tren = susunTren([libur('2026-12-12'), libur('2026-12-13')]);
    assert.equal(tren.semuaLibur, true);
    assert.equal(tren.adaData, false);
    assert.deepEqual(susunTren(undefined).titik, []);
    assert.deepEqual(susunTren([{ tanggal: 'rusak' }, null]).titik, []);
  });

  it('ringkasan teks grafik menyebut jumlah hari dan hari libur', () => {
    const teks = ringkasTren(susunTren([hari('2026-12-11'), libur('2026-12-12')]));
    assert.match(teks, /2 hari/);
    assert.match(teks, /1 hari libur/);
    assert.equal(ringkasTren({ titik: [] }), 'Tidak ada data tren kehadiran.');
  });
});

describe('alpa per kelas', () => {
  it('mempertahankan urutan server dan angka apa adanya', () => {
    const hasil = susunPerKelas({
      data: [
        { kelas_id: 2, kelas: 'X-B', alpa: 5, tercatat: 30, murid_berjalan: 31 },
        { kelas_id: 1, kelas: 'X-A', alpa: 0, tercatat: 28, murid_berjalan: 28 },
      ],
      meta: { sifat_hari: 'MASUK_KBM', tanggal: '2026-12-17' },
    });
    assert.equal(hasil.libur, false);
    assert.deepEqual(hasil.baris.map((b) => b.kelas), ['X-B', 'X-A']);
    assert.equal(hasil.baris[1].alpa, 0);
    assert.equal(hasil.baris[0].murid, 31);
  });

  it('hari libur: bukan tabel nol', () => {
    const lewatMeta = susunPerKelas({
      data: [{ kelas_id: 1, kelas: 'X-A', alpa: null, tercatat: null, murid_berjalan: 28 }],
      meta: { sifat_hari: 'LIBUR' },
    });
    assert.equal(lewatMeta.libur, true);
    assert.deepEqual(lewatMeta.baris, []);
    const lewatNull = susunPerKelas({ data: [{ kelas_id: 1, kelas: 'X-A', alpa: null, tercatat: null, murid_berjalan: 28 }], meta: {} });
    assert.equal(lewatNull.libur, true);
  });

  it('kelas kosong memakai cadangan; daftar kosong bukan libur', () => {
    const hasil = susunPerKelas({ data: [{ kelas_id: 1, kelas: '', alpa: 1, tercatat: 2, murid_berjalan: 2 }], meta: {} });
    assert.equal(hasil.baris[0].kelas, KELAS_KOSONG);
    assert.equal(susunPerKelas({ data: [], meta: { sifat_hari: 'MASUK_KBM' } }).libur, false);
  });
});

describe('blok ringkasan', () => {
  it('keadaan blok', () => {
    assert.equal(keadaanBlok({ status: 'galat' }), 'galat');
    assert.equal(keadaanBlok({ status: 'belum_diatur', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' }), 'belum_diatur');
    assert.equal(keadaanBlok({ kode: 'SEMESTER_AKTIF_BELUM_DIATUR' }), 'belum_diatur');
    assert.equal(keadaanBlok({ hadir: 1 }), 'ok');
    assert.equal(keadaanBlok(undefined), 'kosong');
    assert.equal(semesterBelumDiatur({ status: 'belum_diatur' }), true);
    assert.equal(semesterBelumDiatur({}), false);
  });

  it('hari libur: semua null menjadi keadaan libur, bukan nol dan bukan belum absen', () => {
    const murid = { hadir: null, terlambat: null, izin: null, sakit: null, alpa: null, belum_absen: null };
    const libur = susunKehadiranHariIni(murid, { sifat: 'LIBUR', label: 'Libur nasional' });
    assert.equal(libur.keadaan, 'libur');
    assert.equal(libur.label, 'Libur nasional');
    assert.deepEqual(libur.angka, []);
    // Sifat bukan libur tetapi semua null: bukan "Hari libur" dan bukan nol.
    const tanpa = susunKehadiranHariIni(murid, { sifat: 'MASUK_NON_KBM', label: 'Masuk, tanpa pelajaran' });
    assert.equal(tanpa.keadaan, 'tanpa_data');
  });

  it('hari masuk: enam angka, nol tetap nol, label baku', () => {
    const hasil = susunKehadiranHariIni({ hadir: 2, terlambat: 1, izin: 1, sakit: 1, alpa: 0, belum_absen: 1 }, { sifat: 'MASUK_KBM', label: 'Hari masuk' });
    assert.equal(hasil.keadaan, 'angka');
    assert.deepEqual(hasil.angka.map((a) => a.label), ['Hadir', 'Terlambat', 'Izin', 'Sakit', 'Alpa', 'Belum absen']);
    assert.equal(hasil.angka.find((a) => a.kunci === 'alpa').nilai, 0);
  });

  it('semester belum diatur dan blok galat tidak menjadi angka', () => {
    assert.equal(susunKehadiranHariIni({ status: 'belum_diatur', kode: 'SEMESTER_AKTIF_BELUM_DIATUR' }, { sifat: 'MASUK_KBM' }).keadaan, 'belum_diatur');
    assert.equal(susunKehadiranHariIni({ status: 'galat' }, { sifat: 'MASUK_KBM' }).keadaan, 'galat');
  });

  it('label hari memakai label server, lalu kamus sifat, lalu teks baku', () => {
    assert.equal(labelHari({ sifat: 'LIBUR', label: 'Libur semester' }), 'Libur semester');
    assert.equal(labelHari({ sifat: 'MASUK_KBM' }), 'Masuk, ada pelajaran');
    assert.equal(labelHari({}), 'Status hari tidak tersedia');
  });

  it('label semester dan pekan efektif', () => {
    assert.equal(labelSemester({ semester: 'ganjil', tahun_ajaran: '2026/2027' }), 'Semester Ganjil 2026/2027');
    assert.equal(labelSemester({ status: 'belum_diatur' }), null);
    assert.equal(labelPekanEfektif({ nilai: 22 }), 'Pekan efektif ke-22');
    assert.equal(labelPekanEfektif({ nilai: null }), null);
    assert.equal(labelPekanEfektif({ nilai: 0 }), 'Pekan efektif ke-0');
  });

  it('meta kartu hari memakai teks sumber dari meta, bukan kode hari.sumber', () => {
    const ringkasan = {
      meta: { sumber: 'Kalender sekolah', diperbarui_pada: '2026-12-17T02:00:00.000Z', zona: 'Asia/Jakarta', cara_hitung: 'luar' },
      data: { hari: { sumber: 'POLA_MINGGUAN', cara_hitung: 'Hari efektif', diperbarui_pada: '2026-12-17T02:00:00.000Z', zona: 'Asia/Jakarta' }, bk: { sumber: 'Pengaduan BK', cara_hitung: 'Jumlah', diperbarui_pada: 'x', zona: 'Asia/Jakarta' } },
    };
    assert.equal(metaKartu('hari', ringkasan).sumber, 'Kalender sekolah');
    assert.equal(metaKartu('hari', ringkasan).cara_hitung, 'Hari efektif');
    assert.equal(metaKartu('bk', ringkasan).sumber, 'Pengaduan BK');
    assert.equal(metaKartu('izin_menunggu', ringkasan).sumber, 'Kalender sekolah');
  });
});

describe('Perlu perhatian pada Ringkasan', () => {
  const ringkasanAman = {
    hari: { sifat: 'MASUK_KBM' },
    izin_menunggu: { murid: 2, pegawai: 1 },
    pmb: { status: undefined, menunggu_verifikasi: 4, periode: { nama: 'PMB 2027' } },
  };
  const perKelas = { data: [{ kelas: 'X-B', alpa: 5 }, { kelas: 'X-A', alpa: 1 }] };

  it('menurunkan butir hanya dari data kontrak, tiap butir punya langkah berikutnya', () => {
    const butir = susunPerluPerhatian({ ringkasan: ringkasanAman, perKelas });
    assert.deepEqual(butir.map((b) => b.kunci), ['kelas-alpa', 'beruntun', 'izin', 'pmb']);
    assert.match(butir[0].teks, /X-B, 5 murid/);
    butir.forEach((b) => assert.ok(b.tautan || b.langkah, `butir ${b.kunci} tanpa langkah`));
    const izin = butir.find((b) => b.kunci === 'izin');
    assert.match(izin.langkah, /admin sekolah/);
    assert.equal(izin.tautan, undefined);
  });

  it('tidak pernah memuat butir di luar kontrak (jam mengajar, guru, perangkat ajar)', () => {
    const teks = susunPerluPerhatian({ ringkasan: ringkasanAman, perKelas }).map((b) => b.teks).join(' ');
    assert.doesNotMatch(teks, /jam mengajar|guru|perangkat ajar|tenggat/i);
  });

  it('hari libur: tanpa butir kelas alpa; izin nol dan PMB tidak aktif tidak muncul', () => {
    const butir = susunPerluPerhatian({
      ringkasan: { hari: { sifat: 'LIBUR' }, izin_menunggu: { murid: 0, pegawai: 0 }, pmb: { status: 'tidak_aktif' } },
      perKelas: { data: [{ kelas: 'X-B', alpa: null }] },
    });
    assert.deepEqual(butir.map((b) => b.kunci), ['beruntun']);
  });

  it('kelas dengan alpa nol tidak menjadi butir; blok galat dilewati', () => {
    const butir = susunPerluPerhatian({
      ringkasan: { hari: { sifat: 'MASUK_KBM' }, izin_menunggu: { status: 'galat' }, pmb: { status: 'galat' } },
      perKelas: { data: [{ kelas: 'X-A', alpa: 0 }] },
    });
    assert.deepEqual(butir.map((b) => b.kunci), ['beruntun']);
  });

  it('paling banyak lima butir', () => {
    assert.equal(MAKS_PERLU_PERHATIAN, 5);
    assert.ok(susunPerluPerhatian({ ringkasan: ringkasanAman, perKelas }).length <= 5);
  });

  it('tanpa data sama sekali tetap memberi tautan ke daftar absen beruntun', () => {
    assert.deepEqual(susunPerluPerhatian().map((b) => b.kunci), ['beruntun']);
  });
});

describe('PMB', () => {
  it('tanpa periode aktif: keadaan kosong', () => {
    assert.deepEqual(susunPmb({ data: null, meta: { status: 'tidak_aktif' } }), { aktif: false });
    assert.deepEqual(susunPmb({ data: { status: 'tidak_aktif' } }), { aktif: false });
    assert.deepEqual(susunPmb(undefined), { aktif: false });
  });

  it('periode aktif: angka, berkas, dan gelombang', () => {
    const hasil = susunPmb({
      data: {
        periode: { id: 'p1', nama: 'PMB 2027' }, total_pendaftar: 10, menunggu_verifikasi: 3, diterima: 4,
        berkas: { disetujui: 5, menunggu: 2, perlu_perbaikan: 1 }, gelombang: [{ id: 'g1', nama: 'Gelombang 1', total_pendaftar: 6 }],
      },
      meta: {},
    });
    assert.equal(hasil.aktif, true);
    assert.equal(hasil.total, 10);
    assert.deepEqual(hasil.berkas.map((b) => [b.label, b.nilai]), [['Disetujui', 5], ['Menunggu', 2], ['Perlu perbaikan', 1]]);
    assert.equal(namaPeriode(hasil.periode), 'PMB 2027');
    assert.equal(namaGelombang(hasil.gelombang[0], 0), 'Gelombang 1');
    assert.equal(namaGelombang({}, 1), 'Gelombang 2');
    assert.equal(namaPeriode(null), 'Periode PMB');
  });
});

describe('bantuan: penjelasan dari cache', () => {
  it('mengambil cara hitung dari jawaban yang sudah dimuat dan membiarkan sisanya kosong', () => {
    const topik = kumpulCaraHitung([
      [['kepala-sekolah', 7, 'ringkasan'], { data: { hari: { sumber: 'POLA', cara_hitung: 'Hari efektif' }, bk: { sumber: 'Pengaduan BK', cara_hitung: 'Jumlah pengaduan' } }, meta: { sumber: 'Kalender sekolah' } }],
      [['kepala-sekolah', 7, 'tren', 7], { data: [], meta: { sumber: 'Absensi', cara_hitung: 'Satu catatan per murid' } }],
      [['kepala-sekolah', 7, 'perlu-perhatian', 'tinggi', null, null, 25, 1], { data: [], meta: { sumber: 'Absensi', cara_hitung: 'Persentase alpa' } }],
      [['kepala-sekolah', 7, 'riwayat', 4021, 1], { data: [], meta: { cara_hitung: 'tidak dipakai' } }],
    ]);
    const cari = (k) => topik.find((t) => t.kunci === k);
    assert.equal(cari('hari').cara, 'Hari efektif');
    assert.equal(cari('hari').sumber, 'Kalender sekolah');
    assert.equal(cari('bk').cara, 'Jumlah pengaduan');
    assert.equal(cari('tren').cara, 'Satu catatan per murid');
    assert.equal(cari('tinggi').cara, 'Persentase alpa');
    assert.equal(cari('beruntun').cara, null);
    assert.equal(cari('pmb').cara, null);
  });

  it('cache kosong: semua topik tetap ada tanpa penjelasan', () => {
    const topik = kumpulCaraHitung([]);
    assert.ok(topik.length >= 10);
    assert.ok(topik.every((t) => t.cara === null));
  });
});

describe('warna status kanonik', () => {
  it('hanya jalur palet tema yang sudah ada', () => {
    const palet = {
      success: { main: '#0A7A66', light: '#E6FFFA' }, info: { main: '#0061E0', light: '#EBF3FE' },
      error: { main: '#C2300A', light: '#FDEDE8' }, warning: { main: '#FFAE1F', light: '#FEF5E5', garis: '#9A5B00' },
      grey: { 100: '#F2F6FA', 500: '#5A6A85' },
    };
    STATUS_MURID.forEach((s) => {
      const { utama, tipis } = selesaikanWarna(palet, s.warna);
      assert.match(utama, /^#[0-9A-F]{6}$/i, s.kunci);
      assert.match(tipis, /^#[0-9A-F]{6}$/i, s.kunci);
    });
    assert.equal(selesaikanWarna(palet, 'warning.garis').utama, '#9A5B00');
    assert.equal(selesaikanWarna(palet, 'success').utama, '#0A7A66');
    assert.equal(selesaikanWarna(palet, 'grey.500').utama, '#5A6A85');
    assert.equal(selesaikanWarna(palet, 'tidak-ada').utama, '#5A6A85');
  });
});
