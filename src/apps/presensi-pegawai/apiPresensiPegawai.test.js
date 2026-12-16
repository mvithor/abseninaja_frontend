// Pemanggilan API dengan klien tiruan: jalur, metode, badan, parameter, dan pembacaan galat menurut kontrak
// operasional.MD backend bagian 38.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN_BENTUK_ASING, PESAN_HASIL_TIDAK_PASTI, PESAN_LAYANAN_TIDAK_TERSEDIA, PESAN_TERLALU_SERING, pesanGalatTulis, ambilHariIni, ambilJamKerja, ambilPengaturan,
  ambilRekap, ambilRiwayatPegawai, ambilRiwayatSaya, bacaGalat, hapusJamKerja, kirimKoreksi, kirimMasuk, kirimPulang,
  simpanPengaturan, tambahJamKerja, ubahJamKerja, ulangiMuat,
} from './apiPresensiPegawai.js';

function klienTiruan(jawab) {
  const catatan = [];
  const buat = (metode) => async (...argumen) => {
    catatan.push([metode, ...argumen]);
    const nilai = typeof jawab === 'function' ? jawab(metode, ...argumen) : jawab;
    if (nilai instanceof Error) throw nilai;
    return nilai;
  };
  return { catatan, get: buat('get'), post: buat('post'), put: buat('put'), delete: buat('delete') };
}
const ok = (data, status = 200) => ({ status, data: { data } });
const galatHttp = (status, data, headers) => Object.assign(new Error('http'), { response: { status, data, headers } });
const hariIni = { tanggal: '2026-12-12', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, tanda: [] };

describe('jalur, metode, dan badan', () => {
  it('portal pegawai: hari ini, masuk, pulang, riwayat', async () => {
    const klien = klienTiruan(() => ok({ ...hariIni, daftar: [] }));
    await ambilHariIni(klien);
    await kirimMasuk(klien, { lintang: -6.2, bujur: 106.8, akurasi: 10 });
    await kirimMasuk(klien, {});
    await kirimMasuk(klien);
    await kirimPulang(klien);
    await ambilRiwayatSaya(klien, '2026-12');
    assert.deepEqual(klien.catatan, [
      ['get', '/api/v1/presensi-pegawai/hari-ini'],
      ['post', '/api/v1/presensi-pegawai/masuk', { lintang: -6.2, bujur: 106.8, akurasi: 10 }],
      ['post', '/api/v1/presensi-pegawai/masuk', {}],
      ['post', '/api/v1/presensi-pegawai/masuk', {}],
      ['post', '/api/v1/presensi-pegawai/pulang', {}],
      ['get', '/api/v1/presensi-pegawai/riwayat', { params: { bulan: '2026-12' } }],
    ]);
  });

  it('tidak ada pegawai_id pada jalur pegawai', async () => {
    const klien = klienTiruan(() => ok({ ...hariIni, daftar: [] }));
    await ambilHariIni(klien);
    await kirimMasuk(klien, {});
    await kirimPulang(klien);
    await ambilRiwayatSaya(klien, '2026-12');
    assert.doesNotMatch(JSON.stringify(klien.catatan), /pegawai_id/);
  });

  it('kepala sekolah: rekap, riwayat pegawai, koreksi', async () => {
    const klien = klienTiruan(() => ok({ daftar: [], ringkasan: {}, tanggal: '2026-12-12' }));
    await ambilRekap(klien, '2026-12-11');
    await ambilRiwayatPegawai(klien, { pegawaiId: 7, dari: '2026-11-12', sampai: '2026-12-12' });
    const badan = { pegawai_id: 7, tanggal: '2026-12-11', masuk_at: '2026-12-11T07:00:00+07:00', alasan: 'Lupa menekan Masuk' };
    await kirimKoreksi(klien, badan);
    assert.deepEqual(klien.catatan, [
      ['get', '/api/v1/kepala-sekolah/kehadiran-pegawai', { params: { tanggal: '2026-12-11' } }],
      ['get', '/api/v1/kepala-sekolah/kehadiran-pegawai/riwayat', { params: { pegawai_id: 7, dari: '2026-11-12', sampai: '2026-12-12' } }],
      ['post', '/api/v1/kepala-sekolah/kehadiran-pegawai/koreksi', badan],
    ]);
  });

  it('admin sekolah: pengaturan dan jam kerja (hapus memakai id yang disandikan)', async () => {
    const klien = klienTiruan((metode) => (metode === 'delete' ? { status: 204, data: '' } : ok({ id: 'x' })));
    const bacaDaftar = klienTiruan(() => ok([]));
    await ambilJamKerja(bacaDaftar);
    await ambilPengaturan(klien);
    await simpanPengaturan(klien, { lintang: null, bujur: null, radius_m: 150 });
    await tambahJamKerja(klien, { jam_masuk: '07:00' });
    await ubahJamKerja(klien, 'a/b', { jam_masuk: '07:30' });
    await hapusJamKerja(klien, 'a/b');
    assert.deepEqual(bacaDaftar.catatan, [['get', '/api/v1/admin-sekolah/presensi-pegawai/jam-kerja']]);
    assert.deepEqual(klien.catatan, [
      ['get', '/api/v1/admin-sekolah/presensi-pegawai/pengaturan'],
      ['put', '/api/v1/admin-sekolah/presensi-pegawai/pengaturan', { lintang: null, bujur: null, radius_m: 150 }],
      ['post', '/api/v1/admin-sekolah/presensi-pegawai/jam-kerja', { jam_masuk: '07:00' }],
      ['put', '/api/v1/admin-sekolah/presensi-pegawai/jam-kerja/a%2Fb', { jam_masuk: '07:30' }],
      ['delete', '/api/v1/admin-sekolah/presensi-pegawai/jam-kerja/a%2Fb'],
    ]);
  });
});

describe('pembacaan jawaban', () => {
  it('jawaban berbentuk asing menjadi galat tanpa ulang pada kueri baca', async () => {
    const halaman = klienTiruan(() => ({ status: 200, data: '<html>portal</html>' }));
    await assert.rejects(ambilHariIni(halaman), (g) => g.pesanPengguna === PESAN_BENTUK_ASING && g.tanpaUlang === true);
    await assert.rejects(ambilRekap(halaman, '2026-12-12'), (g) => g.tanpaUlang === true);
    await assert.rejects(ambilRiwayatSaya(klienTiruan(() => ok({ keadaan: 'x' })), '2026-12'), (g) => g.tanpaUlang === true);
  });

  it('penulisan dengan 2xx berbentuk asing dilempar sebagai hasil belum pasti (tanpa respons)', async () => {
    const galat = await kirimMasuk(klienTiruan(() => ({ status: 200, data: {} })), {}).catch((g) => g);
    assert.equal(galat.message, PESAN_BENTUK_ASING);
    assert.equal(bacaGalat(galat).hasilTidakPasti, true);
  });

  it('galat baca membawa keterangan; 4xx tidak diulang, 5xx diulang paling banyak tiga kali', async () => {
    const galat403 = await ambilHariIni(klienTiruan(() => galatHttp(403, { msg: 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.' }))).catch((g) => g);
    assert.equal(galat403.fiturMati, true);
    assert.equal(galat403.pesanPengguna, 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.');
    assert.equal(ulangiMuat(0, galat403), false);
    const galat500 = await ambilHariIni(klienTiruan(() => galatHttp(500, { msg: 'Internal Server Error' }))).catch((g) => g);
    assert.equal(ulangiMuat(0, galat500), true);
    assert.equal(ulangiMuat(3, galat500), false);
  });
});

describe('bacaGalat', () => {
  it('409 memakai msg server', () => {
    for (const kode of ['LIBUR', 'IZIN', 'SAKIT', 'BELUM_MASUK', 'URUTAN_WAKTU', 'SEDANG_DIPROSES', 'JAM_BAWAAN_SUDAH_ADA']) {
      const info = bacaGalat(galatHttp(409, { msg: `Pesan ${kode}`, kode }));
      assert.equal(info.pesan, `Pesan ${kode}`);
      assert.equal(info.kode, kode);
      assert.equal(info.hasilTidakPasti, false);
    }
  });

  it('429 menampilkan teks baku dan membawa jeda dari Retry-After', () => {
    const info = bacaGalat(galatHttp(429, { msg: 'Terlalu banyak permintaan presensi.', kode: 'BATAS_LAJU_PRESENSI' }, { 'retry-after': '17' }));
    assert.equal(info.pesan, PESAN_TERLALU_SERING);
    assert.equal(PESAN_TERLALU_SERING, 'Terlalu sering, coba lagi sebentar');
    assert.equal(info.jedaMs, 17000);
    assert.equal(bacaGalat(galatHttp(429, {})).jedaMs, 10000);
  });

  it('403 fitur mati tanpa kode; 403 sesi web diperlukan meminta masuk kembali', () => {
    const mati = bacaGalat(galatHttp(403, { msg: 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.' }));
    assert.equal(mati.fiturMati, true);
    assert.equal(mati.perluMasukUlang, false);
    const sesi = bacaGalat(galatHttp(403, { msg: 'Masuk kembali melalui web untuk menggunakan Presensi Pegawai.', kode: 'SESI_WEB_DIPERLUKAN' }));
    assert.equal(sesi.perluMasukUlang, true);
    assert.equal(sesi.fiturMati, false);
    assert.equal(bacaGalat(galatHttp(403, { msg: 'Akses ditolak.', kode: 'AKSES_DITOLAK' })).fiturMati, false);
  });

  it('403 otorisasi tanpa kode BUKAN fitur mati: tampil sebagai galat akses dengan msg server', () => {
    for (const msg of [
      'Akses ditolak', 'Akses ditolak.', 'Forbidden: Anda tidak memiliki akses yang diperlukan', 'Sekolah tidak terverifikasi',
    ]) {
      const info = bacaGalat(galatHttp(403, { msg }));
      assert.equal(info.fiturMati, false, msg);
      assert.equal(info.perluMasukUlang, false, msg);
      assert.equal(info.pesan, msg);
      assert.equal(info.tanpaUlang, true);
    }
    // kontrol positif: pesan gerbang fitur tetap dikenali, dengan atau tanpa titik akhir
    assert.equal(bacaGalat(galatHttp(403, { msg: 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.' })).fiturMati, true);
    assert.equal(bacaGalat(galatHttp(403, { msg: 'Fitur presensi_pegawai tidak aktif untuk sekolah ini' })).fiturMati, true);
    // fitur lain yang mati bukan keadaan presensi
    assert.equal(bacaGalat(galatHttp(403, { msg: 'Fitur lad tidak aktif untuk sekolah ini.' })).fiturMati, false);
    // 403 tanpa body
    assert.equal(bacaGalat(galatHttp(403, undefined)).fiturMati, false);
  });

  it('403 fitur mati berkode FITUR_TIDAK_AKTIF: pesan ramah server tampil apa adanya (kode baru)', () => {
    const pesan = 'Fitur Presensi Pegawai belum diaktifkan untuk sekolah ini.';
    const info = bacaGalat(galatHttp(403, { msg: pesan, kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' }));
    assert.equal(info.fiturMati, true);
    assert.equal(info.pesan, pesan);
    assert.equal(info.kode, 'FITUR_TIDAK_AKTIF');
    assert.equal(info.fitur, 'presensi_pegawai');
    assert.equal(info.perluMasukUlang, false);
    assert.equal(info.tanpaUlang, true);
    assert.equal(info.status, 403);
  });

  it('kode baru menentukan walau teks pesan berbeda (bukan pencocokan teks)', () => {
    assert.equal(bacaGalat(galatHttp(403, { msg: 'Teks apa pun yang diubah server', kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' })).fiturMati, true);
    assert.equal(bacaGalat(galatHttp(403, { msg: 'Teks apa pun', kode: 'FITUR_TIDAK_AKTIF' })).fiturMati, true, 'tanpa kunci fitur');
    assert.equal(bacaGalat(galatHttp(403, { msg: 'Teks apa pun', fitur: 'presensi_pegawai' })).fiturMati, true, 'kunci fitur presensi tanpa kode');
  });

  it('pesan lama tanpa kode tetap dikenali sebagai cadangan untuk server yang belum diperbarui', () => {
    const info = bacaGalat(galatHttp(403, { msg: 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.' }));
    assert.equal(info.fiturMati, true);
    assert.equal(info.kode, null);
    assert.equal(info.fitur, null);
    assert.equal(info.pesan, 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.');
  });

  it('403 akses biasa (bukan fitur mati) tetap galat akses, dengan atau tanpa kode lain', () => {
    [
      { msg: 'Akses ditolak.', kode: 'AKSES_DITOLAK' },
      { msg: 'Akses ditolak' },
      { msg: 'Forbidden: Anda tidak memiliki akses yang diperlukan' },
      { msg: 'Sekolah tidak terverifikasi', kode: 'SEKOLAH_TIDAK_TERVERIFIKASI' },
    ].forEach((badan) => {
      const info = bacaGalat(galatHttp(403, badan));
      assert.equal(info.fiturMati, false, JSON.stringify(badan));
      assert.equal(info.pesan, badan.msg);
      assert.equal(info.tanpaUlang, true);
    });
  });

  it('cadangan pesan lama hanya untuk respons tanpa kode dan tanpa kunci fitur', () => {
    const pesan = 'Fitur presensi_pegawai tidak aktif untuk sekolah ini.';
    // tanpa kode dan tanpa fitur: server lama, dikenali (kontrol positif)
    assert.equal(bacaGalat(galatHttp(403, { msg: pesan })).fiturMati, true);
    // kode akses biasa dengan pesan yang kebetulan menyebut presensi_pegawai: galat akses, bukan fitur mati
    const akses = bacaGalat(galatHttp(403, { msg: pesan, kode: 'AKSES_DITOLAK' }));
    assert.equal(akses.fiturMati, false);
    assert.equal(akses.pesan, pesan);
    assert.equal(akses.kode, 'AKSES_DITOLAK');
    // kode lain apa pun juga tidak jatuh ke cadangan
    ['SEKOLAH_TIDAK_TERVERIFIKASI', 'BATAS_LAJU_PRESENSI', 'APA_SAJA'].forEach((kode) => {
      assert.equal(bacaGalat(galatHttp(403, { msg: pesan, kode })).fiturMati, false, kode);
    });
    // prioritas kode sesi tidak berubah
    ['SESI_WEB_DIPERLUKAN', 'SESI_PRESENSI_SAJA'].forEach((kode) => {
      const info = bacaGalat(galatHttp(403, { msg: pesan, kode }));
      assert.equal(info.perluMasukUlang, true, kode);
      assert.equal(info.fiturMati, false, kode);
    });
    // kunci fitur presensi tanpa kode tetap fitur mati; kunci fitur lain tanpa kode tidak jatuh ke cadangan pesan presensi
    assert.equal(bacaGalat(galatHttp(403, { msg: 'x', fitur: 'presensi_pegawai' })).fiturMati, true);
    assert.equal(bacaGalat(galatHttp(403, { msg: pesan, fitur: 'lad' })).fiturMati, false);
  });

  it('gerbang fitur lain (kode sama, fitur berbeda) tidak tampil sebagai "Presensi belum diaktifkan"', () => {
    const info = bacaGalat(galatHttp(403, { msg: 'Fitur LAD belum diaktifkan untuk sekolah ini.', kode: 'FITUR_TIDAK_AKTIF', fitur: 'lad' }));
    assert.equal(info.fiturMati, false);
    assert.equal(info.fitur, 'lad', 'kunci fitur dibawa supaya layar lain dapat memakainya');
    assert.equal(info.kode, 'FITUR_TIDAK_AKTIF');
    assert.equal(info.pesan, 'Fitur LAD belum diaktifkan untuk sekolah ini.');
  });

  it('kode fitur mati hanya berlaku pada 403; status lain tidak ditandai fitur mati', () => {
    [401, 404, 409, 500].forEach((status) => {
      assert.equal(bacaGalat(galatHttp(status, { msg: 'x', kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' })).fiturMati, false, String(status));
    });
  });

  it('sesi web diperlukan menang atas kode fitur mati', () => {
    const info = bacaGalat(galatHttp(403, { msg: 'Masuk kembali melalui web.', kode: 'SESI_WEB_DIPERLUKAN', fitur: 'presensi_pegawai' }));
    assert.equal(info.perluMasukUlang, true);
    assert.equal(info.fiturMati, false);
  });

  it('kueri baca membawa fiturMati dari kode baru ke layar', async () => {
    const galat = await ambilHariIni(klienTiruan(() => galatHttp(403, { msg: 'Fitur Presensi Pegawai belum diaktifkan untuk sekolah ini.', kode: 'FITUR_TIDAK_AKTIF', fitur: 'presensi_pegawai' }))).catch((g) => g);
    assert.equal(galat.fiturMati, true);
    assert.equal(galat.pesanPengguna, 'Fitur Presensi Pegawai belum diaktifkan untuk sekolah ini.');
    assert.equal(ulangiMuat(0, galat), false);
  });

  it('pesan galat tulis: 503 menampilkan layanan tidak tersedia, 5xx lain dan putus jaringan hasil belum pasti', () => {
    assert.equal(pesanGalatTulis(bacaGalat(galatHttp(503, { msg: 'Layanan presensi sementara tidak tersedia.' }))), PESAN_LAYANAN_TIDAK_TERSEDIA);
    assert.equal(pesanGalatTulis(bacaGalat(galatHttp(500, { msg: 'x' }))), PESAN_HASIL_TIDAK_PASTI);
    assert.equal(pesanGalatTulis(bacaGalat(galatHttp(504, {}))), PESAN_HASIL_TIDAK_PASTI);
    assert.equal(pesanGalatTulis(bacaGalat(new Error('Network Error'))), PESAN_HASIL_TIDAK_PASTI);
    assert.equal(pesanGalatTulis(bacaGalat(galatHttp(409, { msg: 'Hari ini libur.', kode: 'LIBUR' }))), 'Hari ini libur.');
    // 503 tetap hasil belum pasti secara klasifikasi (layar memuat ulang data)
    assert.equal(bacaGalat(galatHttp(503, {})).hasilTidakPasti, true);
  });

  it('503 memakai teks baku; 5xx dan tanpa respons adalah hasil belum pasti', () => {
    assert.equal(bacaGalat(galatHttp(503, { msg: 'Layanan presensi sementara tidak tersedia.' })).pesan, PESAN_LAYANAN_TIDAK_TERSEDIA);
    assert.equal(bacaGalat(galatHttp(500, { msg: 'Terjadi kesalahan saat memproses presensi pegawai.' })).hasilTidakPasti, true);
    assert.equal(bacaGalat(new Error('Network Error')).hasilTidakPasti, true);
    assert.equal(bacaGalat(Object.assign(new Error('x'), { tanpaKirim: true })).hasilTidakPasti, false);
  });

  it('400 dan 404 menampilkan msg server; teks bawaan Inggris tidak ditampilkan', () => {
    assert.equal(bacaGalat(galatHttp(400, { msg: 'Jam koreksi wajib berurutan.', kode: 'WAKTU_KOREKSI_TIDAK_SAH' })).pesan, 'Jam koreksi wajib berurutan.');
    assert.equal(bacaGalat(galatHttp(404, { msg: 'Data tidak ditemukan.', kode: 'TIDAK_DITEMUKAN' })).pesan, 'Data tidak ditemukan.');
    assert.doesNotMatch(bacaGalat(galatHttp(502, { msg: 'Bad Gateway' })).pesan, /Bad Gateway/);
  });
});

describe('409 BELUM_JAM_PULANG', () => {
  it('memakai pesan server, atau kalimat baku bila server tidak memberi pesan', () => {
    const info = (data) => bacaGalat(galatHttp(409, data));
    assert.equal(info({ kode: 'BELUM_JAM_PULANG', msg: 'Pulang dibuka pukul 15.00.' }).pesan, 'Pulang dibuka pukul 15.00.');
    assert.equal(info({ kode: 'BELUM_JAM_PULANG' }).pesan, 'Belum jam pulang. Presensi pulang dapat dicatat sesudah jam pulang.');
  });
});
