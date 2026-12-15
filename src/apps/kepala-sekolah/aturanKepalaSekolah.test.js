import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BATAS_TANGGAL, HARI_RENTANG_MAKS, KELAS_KOSONG, MAKS_PERLU_PERHATIAN, NAMA_MURID_KOSONG, PESAN_TANGGAL, STATUS_MURID,
  adalahStatusTindakLanjut, badanTindakLanjut, formatPersen, kumpulCaraHitung, keadaanBlok, keteranganJumlah, labelHari,
  labelKodeCatatan, labelPekanEfektif, labelSemester, labelStatusTindakLanjut, metaKartu, namaGelombang, namaPeriode, paramPerhatian,
  pesanRentang, pesanTanggal, pilihanCatatan, rentangUntukKirim, ringkasTren, selesaikanWarna, semesterBelumDiatur, susunDaftarPerhatian, uraianPerhatian,
  PESAN_BELUM_ADA_DATA, PESAN_BELUM_ADA_DATA_TANGGAL, definisiBantuan, labelBulanTahun, bolehHalamanBerikutnya, blokKepalaGalat, metaPerluPerhatian, DEFINISI_BANTUAN, TIDAK_DITAMPILKAN,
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
    assert.equal(hasil.baris[0].keteranganJumlah, '3 kali dalam 5 hari sekolah');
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
    // Dua desimal dari server dipertahankan dengan pemformat Indonesia.
    assert.equal(formatPersen(12.34), '12,34 persen');
    assert.equal(formatPersen(12.5), '12,5 persen');
    assert.equal(formatPersen(0), '0 persen');
    assert.equal(formatPersen(100), '100 persen');
    assert.equal(formatPersen(33.33), '33,33 persen');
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

  it('tanggal tindak lanjut mengikuti meta.zona: pergantian hari untuk WITA dan WIT', () => {
    // 16 Des 2026 16:15 UTC = 17 Des 00.15 WITA = 17 Des 01.15 WIT = 16 Des 23.15 WIB.
    const waktu = '2026-12-16T16:15:00.000Z';
    const tanggal = (zona) => susunDaftarPerhatian({
      data: [baris({ status_tindak_lanjut: 'SELESAI', tindak_lanjut_pada: waktu })],
      meta: { jenis: 'beruntun', zona },
    }).baris[0].tanggalTindakLanjut;
    assert.equal(tanggal('Asia/Jakarta'), '2026-12-16');
    assert.equal(tanggal('Asia/Makassar'), '2026-12-17');
    assert.equal(tanggal('Asia/Jayapura'), '2026-12-17');
    assert.equal(tanggal(undefined), '2026-12-16');
    // Batas WIT yang berbeda dari WITA: 16:30 UTC masih 17 Des di keduanya, 14:30 UTC hanya 16 Des di WITA (22.30).
    const tepi = (zona, w) => susunDaftarPerhatian({ data: [baris({ tindak_lanjut_pada: w })], meta: { jenis: 'beruntun', zona } }).baris[0].tanggalTindakLanjut;
    assert.equal(tepi('Asia/Makassar', '2026-12-16T15:59:00.000Z'), '2026-12-16');
    assert.equal(tepi('Asia/Jayapura', '2026-12-16T15:00:00.000Z'), '2026-12-17');
    assert.equal(tepi('Asia/Jayapura', '2026-12-16T14:59:00.000Z'), '2026-12-16');
  });

  it('tanggal riwayat memakai meta.zona respons', () => {
    const data = [{ id: 1, status: 'SELESAI', catatan: null, created_at: '2026-12-16T16:15:00.000Z' }];
    assert.equal(susunRiwayat({ data, meta: { zona: 'Asia/Makassar' } }).baris[0].tanggal, '2026-12-17');
    assert.equal(susunRiwayat({ data, meta: { zona: 'Asia/Jayapura' } }).baris[0].tanggal, '2026-12-17');
    assert.equal(susunRiwayat({ data, meta: { zona: 'Asia/Jakarta' } }).baris[0].tanggal, '2026-12-16');
    assert.equal(susunRiwayat({ data, meta: {} }).baris[0].tanggal, '2026-12-16');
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

  it('hari masuk dengan angka null BUKAN libur: masuk tanpa KBM dan masuk KBM tanpa semester aktif', () => {
    const kosong = { hadir: null, sakit: null, izin: null, alpa: null, total: null };
    const tren = susunTren([
      hari('2026-12-14', { sifat_hari: 'MASUK_NON_KBM', ...kosong }),
      hari('2026-12-15', { sifat_hari: 'MASUK_KBM', ...kosong }),
      hari('2026-12-16', { hadir: 0, sakit: 0, izin: 0, alpa: 0, total: 0 }),
    ]);
    [0, 1].forEach((i) => {
      assert.equal(tren.titik[i].libur, false, `titik ${i}`);
      assert.equal(tren.titik[i].tanpaData, true, `titik ${i}`);
      assert.equal(tren.titik[i].hadir, null);
    });
    // Angka nol sungguhan adalah data (bukan libur, bukan tanpa data).
    assert.equal(tren.titik[2].libur, false);
    assert.equal(tren.titik[2].tanpaData, false);
    assert.equal(tren.titik[2].hadir, 0);
    assert.equal(tren.adaData, true);
  });

  it('semua hari masuk tanpa angka: bukan semuaLibur, melainkan semuaTanpaData; teks ringkas tidak menyebut libur', () => {
    const kosong = { hadir: null, sakit: null, izin: null, alpa: null, total: null };
    const tren = susunTren([hari('2026-12-14', { ...kosong }), hari('2026-12-15', { ...kosong })]);
    assert.equal(tren.semuaLibur, false);
    assert.equal(tren.semuaTanpaData, true);
    assert.equal(tren.adaData, false);
    const teks = ringkasTren(tren);
    assert.doesNotMatch(teks, /libur/i);
    assert.match(teks, /2 hari masuk belum ada data kehadiran/);
  });

  it('campuran libur dan masuk tanpa data dibedakan pada ringkasan teks', () => {
    const kosong = { hadir: null, sakit: null, izin: null, alpa: null, total: null };
    const tren = susunTren([libur('2026-12-13'), hari('2026-12-14', { ...kosong }), hari('2026-12-15')]);
    assert.equal(tren.titik[0].libur, true);
    assert.equal(tren.titik[0].tanpaData, false);
    assert.equal(tren.titik[1].tanpaData, true);
    const teks = ringkasTren(tren);
    assert.match(teks, /1 hari libur tanpa angka/);
    assert.match(teks, /1 hari masuk belum ada data kehadiran/);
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

  it('hari masuk tanpa angka tetap menampilkan roster murid_berjalan, bukan libur', () => {
    const roster = [
      { kelas_id: 1, kelas: 'X-A', alpa: null, tercatat: null, murid_berjalan: 28 },
      { kelas_id: 2, kelas: 'X-B', alpa: null, tercatat: null, murid_berjalan: 30 },
    ];
    ['MASUK_NON_KBM', 'MASUK_KBM'].forEach((sifat) => {
      const hasil = susunPerKelas({ data: roster, meta: { sifat_hari: sifat, status: sifat === 'MASUK_KBM' ? 'belum_diatur' : undefined } });
      assert.equal(hasil.libur, false, sifat);
      assert.equal(hasil.tanpaData, true, sifat);
      assert.deepEqual(hasil.baris.map((b) => [b.kelas, b.alpa, b.tercatat, b.murid]), [['X-A', null, null, 28], ['X-B', null, null, 30]], sifat);
    });
    // Tanpa meta.sifat_hari sekalipun, angka null saja tidak menyimpulkan libur.
    assert.equal(susunPerKelas({ data: roster, meta: {} }).libur, false);
  });

  it('hari libur: bukan tabel nol', () => {
    const lewatMeta = susunPerKelas({
      data: [{ kelas_id: 1, kelas: 'X-A', alpa: null, tercatat: null, murid_berjalan: 28 }],
      meta: { sifat_hari: 'LIBUR' },
    });
    assert.equal(lewatMeta.libur, true);
    assert.deepEqual(lewatMeta.baris, []);
    assert.equal(lewatMeta.tanpaData, false);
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
    assert.equal(susunKehadiranHariIni(murid, { sifat: 'MASUK_KBM', label: 'Hari masuk' }).keadaan, 'tanpa_data');
    assert.doesNotMatch(PESAN_BELUM_ADA_DATA, /libur/i);
    assert.doesNotMatch(PESAN_BELUM_ADA_DATA_TANGGAL, /libur/i);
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

describe('batas halaman 1000', () => {
  it('Berikutnya mengikuti tanda server tetapi berhenti di halaman 1000', () => {
    assert.equal(bolehHalamanBerikutnya(true, 1), true);
    assert.equal(bolehHalamanBerikutnya(true, 999), true);
    assert.equal(bolehHalamanBerikutnya(true, 1000), false);
    assert.equal(bolehHalamanBerikutnya(true, 1001), false);
    assert.equal(bolehHalamanBerikutnya(false, 3), false);
    assert.equal(bolehHalamanBerikutnya(undefined, 3), false);
  });
});

describe('meta kartu Perlu perhatian dan galat kepala Ringkasan', () => {
  const ringkasan = {
    data: {
      izin_menunggu: { sumber: 'Perizinan', cara_hitung: 'Jumlah Menunggu.', diperbarui_pada: '2026-12-17T01:05:00.000Z', zona: 'Asia/Jakarta', murid: 1, pegawai: 0 },
      pmb: { status: 'tidak_aktif', sumber: 'PMB', cara_hitung: 'Periode OPEN.' },
    },
    meta: {},
  };
  const perKelas = { data: [], meta: { sumber: 'Absensi', cara_hitung: 'Alpa per kelas.', diperbarui_pada: '2026-12-17T01:00:00.000Z', zona: 'Asia/Jakarta' } };

  it('menyusun sumber, waktu terlama, dan cara hitung dari teks server milik sumbernya', () => {
    const meta = metaPerluPerhatian({ ringkasan, perKelas });
    assert.equal(meta.sumber, 'Absensi; Perizinan');
    assert.equal(meta.diperbarui_pada, '2026-12-17T01:00:00.000Z');
    assert.equal(meta.zona, 'Asia/Jakarta');
    assert.match(meta.cara_hitung, /Alpa per kelas: Alpa per kelas\. Izin menunggu: Jumlah Menunggu\./);
    assert.doesNotMatch(meta.cara_hitung, /PMB/);
  });

  it('tanpa sumber sama sekali: null', () => {
    assert.equal(metaPerluPerhatian({}), null);
    assert.equal(metaPerluPerhatian({ ringkasan: { data: { izin_menunggu: { status: 'galat' } } } }), null);
  });

  it('blok kepala yang galat didaftar satu per satu', () => {
    assert.deepEqual(blokKepalaGalat({ hari: { status: 'galat' }, semester: { status: 'galat' }, pekan_efektif: { nilai: 3 } }).map((b) => b.kunci), ['hari', 'semester']);
    assert.deepEqual(blokKepalaGalat({ pekan_efektif: { status: 'galat' } }).map((b) => b.label), ['Pekan efektif']);
    assert.deepEqual(blokKepalaGalat({ hari: {}, semester: { status: 'belum_diatur' } }), []);
    assert.deepEqual(blokKepalaGalat(undefined), []);
  });
});

describe('teks Bantuan', () => {
  it('peringkat guru: definisi Bantuan menjelaskan halaman Kinerja Guru, bukan lagi "belum tersedia"', () => {
    const d = DEFINISI_BANTUAN.find((x) => x.kunci === 'peringkat-guru');
    assert.equal(d.judul, 'Peringkat guru');
    assert.equal(d.isi, 'Peringkat kinerja administrasi guru tersedia khusus untuk kepala sekolah di halaman Kinerja Guru. Angka hanya dihitung dari hari yang tercatat.');
    assert.equal(TIDAK_DITAMPILKAN.some((t) => /Peringkat guru/.test(t)), false);
    assert.equal(TIDAK_DITAMPILKAN.some((t) => /belum tersedia/.test(t)), false);
  });

  it('tidak menyatakan akhir pekan tidak dihitung; mengikuti hari yang menandai alpa menurut kalender sekolah', () => {
    const semua = DEFINISI_BANTUAN.map((d) => d.isi).join(' ');
    assert.doesNotMatch(semua, /akhir pekan[^.]*tidak dihitung/i);
    assert.doesNotMatch(semua, /Akhir pekan dan libur tidak dihitung/);
    const hariSekolah = DEFINISI_BANTUAN.find((d) => d.kunci === 'hari-sekolah').isi;
    assert.match(hariSekolah, /menandai alpa menurut kalender sekolah/);
    assert.match(hariSekolah, /Sabtu atau Minggu/);
  });
});

describe('definisiBantuan menurut jabatan (SS-W)', () => {
  it('bawaan sama dengan DEFINISI_BANTUAN dan menyebut kepala sekolah', () => {
    assert.deepEqual(definisiBantuan(), DEFINISI_BANTUAN);
    assert.match(DEFINISI_BANTUAN.find((d) => d.kunci === 'izin').isi, /kepala sekolah tidak memutus izin di sini\./);
  });

  it('madrasah memakai kepala madrasah; hanya kalimat jabatan yang berubah', () => {
    const madrasah = definisiBantuan('kepala madrasah');
    assert.match(madrasah.find((d) => d.kunci === 'izin').isi, /Keputusan ada di admin sekolah; kepala madrasah tidak memutus izin di sini\./);
    assert.doesNotMatch(madrasah.map((d) => d.isi).join(' '), /kepala sekolah/);
    assert.deepEqual(madrasah.map((d) => d.kunci), DEFINISI_BANTUAN.map((d) => d.kunci));
    // Dua kalimat memuat jabatan: izin menunggu dan peringkat guru (DK-B).
    assert.match(madrasah.find((d) => d.kunci === 'peringkat-guru').isi, /khusus untuk kepala madrasah di halaman Kinerja Guru\./);
    madrasah.filter((d) => d.kunci !== 'izin' && d.kunci !== 'peringkat-guru').forEach((d) => assert.equal(d.isi, DEFINISI_BANTUAN.find((x) => x.kunci === d.kunci).isi));
  });
});

describe('nama bulan dan tahun (kolom Jumlah Absen Tinggi)', () => {
  it('mengubah tanggal awal bulan menjadi nama bulan Indonesia dan tahun', () => {
    assert.equal(labelBulanTahun('2026-12-01'), 'Des 2026');
    assert.equal(labelBulanTahun('2026-01-01'), 'Jan 2026');
    assert.equal(labelBulanTahun('2026-08'), 'Agu 2026');
    assert.equal(labelBulanTahun('2027-05-01'), 'Mei 2027');
  });

  it('semua bulan punya singkatan Indonesia yang berbeda', () => {
    const hasil = Array.from({ length: 12 }, (_v, i) => labelBulanTahun(`2026-${String(i + 1).padStart(2, '0')}-01`));
    assert.deepEqual(hasil, ['Jan 2026', 'Feb 2026', 'Mar 2026', 'Apr 2026', 'Mei 2026', 'Jun 2026', 'Jul 2026', 'Agu 2026', 'Sep 2026', 'Okt 2026', 'Nov 2026', 'Des 2026']);
  });

  it('kosong menjadi null; teks lain atau bulan tidak sah tampil apa adanya', () => {
    assert.equal(labelBulanTahun(null), null);
    assert.equal(labelBulanTahun(''), null);
    assert.equal(labelBulanTahun('Desember'), 'Desember');
    assert.equal(labelBulanTahun('2026-13-01'), '2026-13-01');
  });

  it('baris absen tinggi memakai label bulan, bukan tanggal mentah', () => {
    const hasil = susunDaftarPerhatian({
      data: [{ siswa_id: 1, nama: 'A', kelas: 'X', jumlah: 4, hari_sekolah: 20, bulan: '2026-12-01', persen_alpa: 20, status_tindak_lanjut: 'BELUM' }],
      meta: { jenis: 'tinggi' },
    });
    assert.equal(hasil.baris[0].bulan, 'Des 2026');
  });
});

describe('cap waktu kosong tidak menjadi 07.00 WIB (temuan 21)', () => {
  it('teksDiperbarui melewati label bila tidak ada cap waktu sah', () => {
    assert.equal(teksDiperbarui({ diperbarui_pada: null, zona: 'Asia/Jakarta' }), null);
    assert.equal(teksDiperbarui({ diperbarui_pada: '', zona: 'Asia/Jakarta' }), null);
    assert.equal(teksDiperbarui({ diperbarui_pada: undefined }), null);
    assert.equal(teksDiperbarui({ diperbarui_pada: false }), null);
    assert.equal(teksDiperbarui({ diperbarui_pada: '2026-12-17T01:05:00.000Z', zona: 'Asia/Jakarta' }), 'Diperbarui 08.05 WIB');
  });

  it('meta Perlu perhatian membuang nilai kosong sebelum menyaring dan mengurutkan waktu', () => {
    const tanpaWaktu = { data: { izin_menunggu: { sumber: 'Perizinan', cara_hitung: 'Jumlah.', diperbarui_pada: null, zona: 'Asia/Jakarta' } } };
    const perKelas = { meta: { sumber: 'Absensi', cara_hitung: 'Alpa.', diperbarui_pada: null } };
    const meta = metaPerluPerhatian({ ringkasan: tanpaWaktu, perKelas });
    assert.equal(meta.diperbarui_pada, undefined);
    assert.equal(teksDiperbarui(meta), null);
    // Satu sumber punya cap waktu sah: dipakai, yang kosong dilewati.
    const campur = metaPerluPerhatian({
      ringkasan: tanpaWaktu,
      perKelas: { meta: { sumber: 'Absensi', cara_hitung: 'Alpa.', diperbarui_pada: '2026-12-17T01:00:00.000Z', zona: 'Asia/Jakarta' } },
    });
    assert.equal(campur.diperbarui_pada, '2026-12-17T01:00:00.000Z');
    assert.equal(teksDiperbarui(campur), 'Diperbarui 08.00 WIB');
  });
});

describe('baris perlu perhatian: angka besar dan satuannya', () => {
  const baris = (jenis, b, meta = {}) => susunDaftarPerhatian({ data: [{ siswa_id: 1, nama: 'A', kelas: 'X', ...b }], meta: { jenis, ...meta } }).baris[0];
  it('beruntun: angka, satuan, dan jendela; tinggi dan terlambat; tanpa angka tetap kosong', () => {
    assert.deepEqual([baris('beruntun', { jumlah: 3 }).angka, baris('beruntun', { jumlah: 3 }).satuan, baris('beruntun', { jumlah: 3 }).catatan], [3, 'kali', 'dalam 5 hari sekolah']);
    assert.equal(baris('beruntun', { jumlah: 3 }, { jendela_hari_sekolah: 7 }).catatan, 'dalam 7 hari sekolah');
    const t = baris('tinggi', { jumlah: 4, hari_sekolah: 20 });
    assert.deepEqual([t.angka, t.satuan, t.catatan], [4, 'hari', 'dari 20 hari sekolah']);
    const l = baris('terlambat', { jumlah: 5 });
    assert.deepEqual([l.angka, l.satuan, l.catatan], [5, 'kali', 'terlambat']);
    for (const jenis of ['beruntun', 'tinggi', 'terlambat']) {
      const r = baris(jenis, { jumlah: null, hari_sekolah: 20 });
      assert.deepEqual([r.angka, r.satuan, r.catatan], [null, '', null], jenis);
    }
  });
  it('uraian jenis memakai jendela', () => {
    assert.match(uraianPerhatian('beruntun', 6), /6 hari sekolah/);
    assert.ok(uraianPerhatian('tinggi'));
  });
});
