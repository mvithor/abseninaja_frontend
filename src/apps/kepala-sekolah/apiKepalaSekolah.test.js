import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DASAR, JALUR, JEDA_BAWAAN_DETIK, PESAN_AUDIT_TIDAK_TERSEDIA, PESAN_BENTUK_ASING, PESAN_HASIL_TIDAK_PASTI, PESAN_MUAT_GAGAL,
  PESAN_SIBUK, PESAN_SIMPAN_GAGAL, PESAN_TANPA_AKSES, PESAN_TERLALU_BANYAK, ambilPerKelas, ambilPerhatian, ambilPmb, ambilRingkasan,
  JEDA_OTOMATIS_MAKS_DETIK, LIMIT_RIWAYAT, OPSI_KUERI, OPSI_KUERI_NAMA, ambilRiwayat, ambilTren, bacaGalat, bacaGalatTulis, detikTunggu, jedaUlang, kirimTindakLanjut, kunciDaftarPerhatian, kunciKepsek,
  kunciBantuan, kunciPerKelas, kunciPerhatian, kunciPmb, kunciRingkasan, kunciRiwayat, kunciRiwayatMurid, kunciTren, pesanGalatKueri, ulangiMuat,
} from './apiKepalaSekolah.js';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import {
  CAKUPAN, buatPenyimpanTenggat, detikDariRetryAfter, penyimpanTenggat,
} from './tenggat.js';
import { penyimpanKunciHasilTidakPasti } from '../../utils/hasilTidakPasti.js';

/** Klien tiruan yang mencatat setiap panggilan. */
function klienTiruan(jawab = () => ({ data: { data: [], meta: {} } })) {
  const panggilan = [];
  return {
    panggilan,
    get: async (jalur, opsi) => { panggilan.push({ metode: 'get', jalur, params: opsi?.params }); return jawab(jalur, opsi); },
    post: async (jalur, badan) => { panggilan.push({ metode: 'post', jalur, badan }); return jawab(jalur, { badan }); },
  };
}

const galatHttp = (status, data, headers) => Object.assign(new Error(`HTTP ${status}`), { response: { status, data, headers } });

describe('kunci kueri memuat pengguna dan semua parameter', () => {
  it('semua kunci diawali kepala-sekolah dan id pengguna', () => {
    const daftar = [
      kunciKepsek(7), kunciRingkasan(7), kunciTren(7, 7), kunciPerKelas(7, '2026-12-17'), kunciPmb(7), kunciDaftarPerhatian(7),
      kunciPerhatian(7, { jenis: 'tinggi' }), kunciRiwayat(7, 4021, 1), kunciRiwayatMurid(7, 4021),
    ];
    daftar.forEach((kunci) => assert.deepEqual(kunci.slice(0, 2), ['kepala-sekolah', 7]));
  });

  it('kunci baru K3 (bantuan) memuat pengguna; pemisahan sekolah pada sesi yang sama oleh bersihkanCachePrivat, sama seperti kunci tetangganya', () => {
    assert.deepEqual(kunciBantuan(7).slice(0, 2), ['kepala-sekolah', 7]);
    assert.notDeepEqual(kunciBantuan(7), kunciBantuan(8));
  });

  it('pengguna berbeda tidak berbagi kunci', () => {
    assert.notDeepEqual(kunciRingkasan(7), kunciRingkasan(8));
    assert.notDeepEqual(kunciPerhatian(7, { jenis: 'beruntun' }), kunciPerhatian(8, { jenis: 'beruntun' }));
    assert.notDeepEqual(kunciRiwayat(7, 1, 1), kunciRiwayat(8, 1, 1));
  });

  it('setiap parameter membedakan kunci', () => {
    const dasar = { jenis: 'beruntun', halaman: 1 };
    const kunci = (ubah) => JSON.stringify(kunciPerhatian(7, { ...dasar, ...ubah }));
    assert.notEqual(kunci({}), kunci({ jenis: 'tinggi' }));
    assert.notEqual(kunci({}), kunci({ halaman: 2 }));
    assert.notEqual(kunci({}), kunci({ dari: '2026-12-01', sampai: '2026-12-10' }));
    assert.notEqual(kunci({ dari: '2026-12-01', sampai: '2026-12-10' }), kunci({ dari: '2026-12-02', sampai: '2026-12-10' }));
    assert.notEqual(kunci({}), kunci({ limit: 50 }));
    assert.notDeepEqual(kunciTren(7, 7), kunciTren(7, 30));
    assert.notDeepEqual(kunciPerKelas(7, '2026-12-16'), kunciPerKelas(7, '2026-12-17'));
    assert.notDeepEqual(kunciPerKelas(7, null), kunciPerKelas(7, '2026-12-17'));
    assert.notDeepEqual(kunciRiwayat(7, 1, 1), kunciRiwayat(7, 2, 1));
    assert.notDeepEqual(kunciRiwayat(7, 1, 1), kunciRiwayat(7, 1, 2));
  });

  it('kunci unik per fungsi pengambil: tidak ada dua kueri berbeda memakai kunci yang sama', () => {
    const kunci = [
      kunciRingkasan(7), kunciTren(7, 7), kunciPerKelas(7, null), kunciPmb(7), kunciPerhatian(7, { jenis: 'beruntun' }), kunciRiwayat(7, 1, 1),
    ].map((k) => JSON.stringify(k));
    assert.equal(new Set(kunci).size, kunci.length);
  });

  it('awalan daftar dan riwayat murid cocok dengan kunci lengkapnya (invalidasi terarah)', () => {
    const awalanDaftar = kunciDaftarPerhatian(7);
    const lengkap = kunciPerhatian(7, { jenis: 'terlambat', halaman: 3 });
    assert.deepEqual(lengkap.slice(0, awalanDaftar.length), awalanDaftar);
    const awalanRiwayat = kunciRiwayatMurid(7, 4021);
    assert.deepEqual(kunciRiwayat(7, 4021, 2).slice(0, awalanRiwayat.length), awalanRiwayat);
    assert.notDeepEqual(kunciRiwayat(7, 4022, 1).slice(0, awalanRiwayat.length), awalanRiwayat);
    assert.notDeepEqual(kunciRingkasan(7).slice(0, awalanDaftar.length), awalanDaftar);
  });
});

describe('header Retry-After', () => {
  it('membaca detik dari objek biasa, dari AxiosHeaders tiruan, dan dari angka', () => {
    assert.equal(detikTunggu({ 'retry-after': '5' }), 5);
    assert.equal(detikTunggu({ 'Retry-After': '3' }), 3);
    assert.equal(detikTunggu({ get: (n) => (n === 'retry-after' ? '4' : undefined) }), 4);
    assert.equal(detikTunggu({ 'retry-after': 7 }), 7);
  });

  it('tidak terbaca: bawaan 2 detik', () => {
    assert.equal(JEDA_BAWAAN_DETIK, 2);
    assert.equal(detikTunggu(undefined), 2);
    assert.equal(detikTunggu({}), 2);
    assert.equal(detikTunggu({ 'retry-after': '' }), 2);
    assert.equal(detikTunggu({ 'retry-after': 'segera' }), 2);
    assert.equal(detikTunggu({ 'retry-after': '-3' }), 2);
  });

  it('nilai besar tidak dipotong: 90 detik tetap 90; hanya dibatasi satu jam', () => {
    assert.equal(detikTunggu({ 'retry-after': '0' }), 1);
    assert.equal(detikTunggu({ 'retry-after': '90' }), 90);
    assert.equal(detikTunggu({ 'retry-after': '120' }), 120);
    assert.equal(detikTunggu({ 'retry-after': '3600' }), 3600);
    assert.equal(detikTunggu({ 'retry-after': '99999' }), 3600);
    assert.equal(detikTunggu({ 'retry-after': '1.2' }), 2);
  });

  it('tanggal HTTP sah dibaca sebagai selisih dari sekarang, bukan jatuh ke bawaan', () => {
    const sekarang = Date.parse('2026-12-17T01:00:00.000Z');
    assert.equal(detikTunggu({ 'retry-after': 'Thu, 17 Dec 2026 01:01:30 GMT' }, sekarang), 90);
    assert.equal(detikTunggu({ 'retry-after': 'Thu, 17 Dec 2026 01:00:07 GMT' }, sekarang), 7);
    // Tanggal yang sudah lewat: tunggu minimal satu detik, bukan bawaan 2 detik.
    assert.equal(detikTunggu({ 'retry-after': 'Thu, 17 Dec 2026 00:59:00 GMT' }, sekarang), 1);
    assert.equal(detikDariRetryAfter('Thu, 17 Dec 2026 02:00:00 GMT', sekarang), 3600);
  });
});

describe('membaca galat', () => {
  it('503 DASHBOARD_SIBUK: msg server dipertahankan, pesan baku hanya bila server tidak memberi pesan', () => {
    const info = bacaGalat(galatHttp(503, { msg: 'Sistem sedang sibuk, coba lagi sebentar.', kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '2' }));
    assert.equal(info.sibuk, true);
    assert.equal(info.tunggu, 2);
    assert.equal(info.pesan, 'Sistem sedang sibuk, coba lagi sebentar.');
    assert.equal(bacaGalat(galatHttp(503, { kode: 'DASHBOARD_SIBUK' })).pesan, PESAN_SIBUK);
    assert.equal(PESAN_SIBUK, 'Sistem sibuk, coba lagi sebentar.');
    const tanpaHeader = bacaGalat(galatHttp(503, { kode: 'DASHBOARD_SIBUK' }));
    assert.equal(tanpaHeader.tunggu, 2);
    assert.equal(bacaGalat(galatHttp(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '9' })).tunggu, 9);
  });

  it('503 AUDIT_DASHBOARD_TIDAK_TERSEDIA: msg server lalu "Coba lagi nanti."', () => {
    const info = bacaGalat(galatHttp(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }));
    assert.equal(info.auditTidakTersedia, true);
    assert.equal(info.pesan, 'Audit akses sementara tidak tersedia. Coba lagi nanti.');
    assert.equal(info.bisaUlangOtomatis, false);
    assert.equal(bacaGalat(galatHttp(503, { kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' })).pesan, `${PESAN_AUDIT_TIDAK_TERSEDIA} Coba lagi nanti.`);
  });

  it('429 menghormati Retry-After dan boleh diulang', () => {
    const info = bacaGalat(galatHttp(429, { msg: 'x' }, { 'retry-after': '11' }));
    assert.equal(info.tunggu, 11);
    assert.equal(info.bisaUlangOtomatis, true);
    assert.equal(info.pesan, 'x');
    assert.equal(bacaGalat(galatHttp(429, {})).pesan, PESAN_TERLALU_BANYAK);
    assert.equal(bacaGalat(galatHttp(429, {})).tunggu, 2);
    assert.equal(bacaGalat(galatHttp(429, {}, { 'retry-after': '90' })).tunggu, 90);
  });

  it('403 menandai tanpa akses; 401 tidak diulang', () => {
    const info = bacaGalat(galatHttp(403, { kode: 'AKSES_DITOLAK' }));
    assert.equal(info.tanpaAkses, true);
    assert.equal(info.pesan, PESAN_TANPA_AKSES);
    assert.equal(bacaGalat(galatHttp(401, {})).bisaUlangOtomatis, false);
  });

  it('400 menampilkan msg server; teks bawaan bahasa Inggris diganti pesan baku', () => {
    assert.equal(bacaGalat(galatHttp(400, { msg: 'Tanggal tidak boleh sesudah hari ini.', kode: 'MASUKAN_TIDAK_SAH' })).pesan, 'Tanggal tidak boleh sesudah hari ini.');
    assert.equal(bacaGalat(galatHttp(500, { msg: 'Internal Server Error' })).pesan, PESAN_MUAT_GAGAL);
    assert.equal(bacaGalat(galatHttp(400, { msg: 'x' })).bisaUlangOtomatis, false);
  });

  it('tanpa respons (jaringan) dan 5xx boleh diulang', () => {
    assert.equal(bacaGalat(new Error('Network Error')).bisaUlangOtomatis, true);
    assert.equal(bacaGalat(galatHttp(500, {})).bisaUlangOtomatis, true);
    assert.equal(bacaGalat(galatHttp(502, '<html>')).bisaUlangOtomatis, true);
  });
});

describe('membaca galat tulis (POST tindak lanjut)', () => {
  it('422 CATATAN_TIDAK_BAKU dan 409 SISWA_TIDAK_AKTIF: pesan server, hasil pasti', () => {
    const baku = bacaGalatTulis(galatHttp(422, { msg: 'Catatan harus salah satu kode baku.', kode: 'CATATAN_TIDAK_BAKU' }));
    assert.equal(baku.hasilTidakPasti, false);
    assert.equal(baku.pesan, 'Catatan harus salah satu kode baku.');
    const tidakAktif = bacaGalatTulis(galatHttp(409, { msg: 'Murid sudah tidak aktif.', kode: 'SISWA_TIDAK_AKTIF' }));
    assert.equal(tidakAktif.pesan, 'Murid sudah tidak aktif.');
    assert.equal(tidakAktif.hasilTidakPasti, false);
    assert.equal(bacaGalatTulis(galatHttp(422, {})).pesan, PESAN_SIMPAN_GAGAL);
  });

  it('503 sibuk dan audit pasti tidak menulis, jadi aman diulang', () => {
    const sibuk = bacaGalatTulis(galatHttp(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '2' }));
    assert.equal(sibuk.hasilTidakPasti, false);
    assert.equal(sibuk.sibuk, true);
    assert.equal(sibuk.tunggu, 2);
    assert.equal(sibuk.pesan, PESAN_SIBUK);
    const audit = bacaGalatTulis(galatHttp(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }));
    assert.equal(audit.hasilTidakPasti, false);
    assert.match(audit.pesan, /Coba lagi nanti\.$/);
  });

  it('putus jaringan dan 5xx lain: hasil belum pasti', () => {
    assert.equal(bacaGalatTulis(new Error('Network Error')).hasilTidakPasti, true);
    assert.equal(bacaGalatTulis(new Error('Network Error')).pesan, PESAN_HASIL_TIDAK_PASTI);
    assert.equal(bacaGalatTulis(galatHttp(500, { kode: 'DASHBOARD_GAGAL' })).hasilTidakPasti, true);
    // msg server dipertahankan dan panduan pemulihan ditulis di sampingnya.
    const dengan = bacaGalatTulis(galatHttp(500, { msg: 'Terjadi gangguan sementara.', kode: 'DASHBOARD_GAGAL' }));
    assert.equal(dengan.pesan, `Terjadi gangguan sementara. ${PESAN_HASIL_TIDAK_PASTI}`);
    assert.equal(bacaGalatTulis(galatHttp(500, { msg: 'Internal Server Error' })).pesan, PESAN_HASIL_TIDAK_PASTI);
    assert.equal(bacaGalatTulis(galatHttp(503, { kode: 'LAIN' })).hasilTidakPasti, true);
  });

  it('galat yang tidak pernah dikirim bukan hasil belum pasti', () => {
    const info = bacaGalatTulis(Object.assign(new Error('Tidak dikirim'), { tanpaKirim: true }));
    assert.equal(info.hasilTidakPasti, false);
  });

  it('403 dan 401 memakai pesan baku, bukan pesan server', () => {
    assert.equal(bacaGalatTulis(galatHttp(403, { msg: 'rahasia' })).pesan, PESAN_TANPA_AKSES);
  });
});

describe('ulang kueri', () => {
  it('hanya galat yang boleh diulang, paling banyak dua kali', () => {
    const jaringan = { info: bacaGalat(new Error('x')) };
    assert.equal(ulangiMuat(0, jaringan), true);
    assert.equal(ulangiMuat(1, jaringan), true);
    assert.equal(ulangiMuat(2, jaringan), false);
    assert.equal(ulangiMuat(0, { info: bacaGalat(galatHttp(400, {})) }), false);
    assert.equal(ulangiMuat(0, { info: bacaGalat(galatHttp(403, {})) }), false);
    assert.equal(ulangiMuat(0, { info: bacaGalat(galatHttp(503, { kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' })) }), false);
    assert.equal(ulangiMuat(0, new Error('tanpa info')), false);
  });

  it('jeda mengikuti Retry-After pada 429, selain itu naik', () => {
    assert.equal(jedaUlang(0, { info: bacaGalat(galatHttp(429, {}, { 'retry-after': '5' })) }), 5000);
    assert.equal(jedaUlang(0, { info: { tunggu: null } }), 1000);
    assert.equal(jedaUlang(1, { info: { tunggu: null } }), 2000);
    assert.equal(jedaUlang(9, { info: { tunggu: null } }), 4000);
  });

  it('pesan galat kueri memakai pesan pengguna atau pesan baku', () => {
    assert.equal(pesanGalatKueri({ isError: false }), '');
    assert.equal(pesanGalatKueri({ isError: true, error: { pesanPengguna: 'Bentuk' } }), 'Bentuk');
    assert.equal(pesanGalatKueri({ isError: true, error: new Error('mentah') }), PESAN_MUAT_GAGAL);
  });
});

describe('pemanggilan', () => {
  it('semua jalur memakai prefiks /api/v1/kepala-sekolah', () => {
    assert.equal(DASAR, '/api/v1/kepala-sekolah');
    [JALUR.ringkasan, JALUR.tren, JALUR.perKelas, JALUR.perhatian, JALUR.pmb, JALUR.tindakLanjut(4021)].forEach((j) => {
      assert.ok(j.startsWith('/api/v1/kepala-sekolah/'), j);
    });
    assert.equal(JALUR.tindakLanjut(4021), '/api/v1/kepala-sekolah/murid/4021/tindak-lanjut');
  });

  it('satu panggilan per fungsi dengan parameter yang benar', async () => {
    const klien = klienTiruan((jalur) => (jalur === JALUR.ringkasan ? { data: { data: { hari: {} }, meta: { sumber: 'x' } } } : { data: { data: [], meta: {} } }));
    await ambilRingkasan(klien);
    await ambilTren(klien, 30);
    await ambilPerKelas(klien, '2026-12-16');
    await ambilPerKelas(klien, null);
    await ambilPerhatian(klien, { jenis: 'tinggi', halaman: 2 });
    await ambilPerhatian(klien, { jenis: 'beruntun', dari: '2026-12-01', sampai: '2026-12-10' });
    await ambilRiwayat(klien, 4021, { halaman: 3 });
    assert.equal(klien.panggilan.length, 7);
    assert.deepEqual(klien.panggilan.map((p) => p.jalur), [
      JALUR.ringkasan, JALUR.tren, JALUR.perKelas, JALUR.perKelas, JALUR.perhatian, JALUR.perhatian, JALUR.tindakLanjut(4021),
    ]);
    assert.deepEqual(klien.panggilan[1].params, { hari: 30 });
    assert.deepEqual(klien.panggilan[2].params, { tanggal: '2026-12-16' });
    assert.equal(klien.panggilan[3].params, undefined);
    assert.deepEqual(klien.panggilan[4].params, { jenis: 'tinggi', limit: 25, halaman: 2 });
    assert.deepEqual(klien.panggilan[5].params, { jenis: 'beruntun', limit: 25, halaman: 1, dari: '2026-12-01', sampai: '2026-12-10' });
    assert.deepEqual(klien.panggilan[6].params, { limit: 10, halaman: 3 });
  });

  it('tidak pernah mengirim sekolah_id atau kunci lain di luar kontrak', async () => {
    const klien = klienTiruan();
    await ambilPerhatian(klien, { jenis: 'beruntun', sekolah_id: 1, nama: 'x' });
    assert.deepEqual(Object.keys(klien.panggilan[0].params).sort(), ['halaman', 'jenis', 'limit']);
  });

  it('PMB tanpa periode aktif: data null diterima', async () => {
    const klien = klienTiruan(() => ({ data: { data: null, meta: { status: 'tidak_aktif' } } }));
    const hasil = await ambilPmb(klien);
    assert.equal(hasil.data, null);
    assert.equal(hasil.meta.status, 'tidak_aktif');
  });

  it('bentuk jawaban asing menjadi galat tanpa ulang', async () => {
    const asing = klienTiruan(() => ({ data: '<html>portal</html>' }));
    await assert.rejects(ambilTren(asing, 7), (galat) => {
      assert.equal(galat.pesanPengguna, PESAN_BENTUK_ASING);
      assert.equal(ulangiMuat(0, galat), false);
      return true;
    });
    await assert.rejects(ambilRingkasan(klienTiruan(() => ({ data: { data: [] } }))), (g) => g.pesanPengguna === PESAN_BENTUK_ASING);
  });

  it('galat HTTP dibungkus dengan pesan server dan keterangan', async () => {
    const klien = { get: async () => { throw galatHttp(400, { msg: 'Tanggal di luar jendela.', kode: 'MASUKAN_TIDAK_SAH' }); } };
    await assert.rejects(ambilPerKelas(klien, '2026-12-16'), (galat) => {
      assert.equal(galat.pesanPengguna, 'Tanggal di luar jendela.');
      assert.equal(galat.info.status, 400);
      return true;
    });
  });

  it('riwayat dengan id tidak sah tidak memanggil server', async () => {
    const klien = klienTiruan();
    await assert.rejects(ambilRiwayat(klien, NaN));
    await assert.rejects(ambilRiwayat(klien, '4021'));
    await assert.rejects(ambilRiwayat(klien, 0));
    assert.equal(klien.panggilan.length, 0);
  });

  it('POST mengirim status dan catatan baku; badan hanya dari fungsi pembentuk', async () => {
    const klien = klienTiruan(() => ({ data: { data: { id: 1, status: 'SELESAI' }, meta: { kode_catatan: ['HUBUNGI_WALI'] } } }));
    const hasil = await kirimTindakLanjut(klien, 4021, { status: 'SELESAI', catatan: 'HUBUNGI_WALI' });
    assert.equal(klien.panggilan.length, 1);
    assert.equal(klien.panggilan[0].metode, 'post');
    assert.equal(klien.panggilan[0].jalur, JALUR.tindakLanjut(4021));
    assert.deepEqual(klien.panggilan[0].badan, { status: 'SELESAI', catatan: 'HUBUNGI_WALI' });
    assert.deepEqual(hasil.meta.kode_catatan, ['HUBUNGI_WALI']);
  });

  it('POST tanpa status atau id tidak sah tidak dikirim', async () => {
    const klien = klienTiruan();
    await assert.rejects(kirimTindakLanjut(klien, 4021, null));
    await assert.rejects(kirimTindakLanjut(klien, 4021, {}));
    await assert.rejects(kirimTindakLanjut(klien, 'abc', { status: 'SELESAI' }));
    assert.equal(klien.panggilan.length, 0);
  });

  it('POST dengan jawaban 2xx tak dikenal (mis. halaman portal) bukan keberhasilan', async () => {
    const klien = klienTiruan(() => ({ data: '<html>portal</html>' }));
    await assert.rejects(kirimTindakLanjut(klien, 1, { status: 'SELESAI' }));
  });
});

describe('opsi kueri', () => {
  it('data bernama murid dilepas dari cache lebih cepat daripada kueri agregat', () => {
    assert.ok(OPSI_KUERI_NAMA.gcTime <= 60_000);
    assert.equal(OPSI_KUERI.gcTime, undefined);
    assert.equal(OPSI_KUERI.refetchOnWindowFocus, false);
    assert.equal(OPSI_KUERI.retry, ulangiMuat);
    assert.equal(OPSI_KUERI.retryDelay, jedaUlang);
  });
});

describe('tenggat Retry-After per sesi dan cakupan', () => {
  const buatWaktu = () => { const w = { kini: 1_000_000, sesi: 1 }; return w; };
  const penyimpan = (w) => buatPenyimpanTenggat({ sesi: () => w.sesi, sekarang: () => w.kini });

  it('mencatat tenggat dan menghitung mundur', () => {
    const w = buatWaktu();
    const p = penyimpan(w);
    assert.equal(p.sisaDetik(CAKUPAN.tulis), 0);
    p.catat(CAKUPAN.tulis, 90);
    assert.equal(p.sisaDetik(CAKUPAN.tulis), 90);
    w.kini += 30_000;
    assert.equal(p.sisaDetik(CAKUPAN.tulis), 60);
    w.kini += 61_000;
    assert.equal(p.sisaDetik(CAKUPAN.tulis), 0);
  });

  it('per cakupan: tulis tidak menahan cakupan semua, dan sebaliknya semua menahan keduanya', () => {
    const w = buatWaktu();
    const p = penyimpan(w);
    p.catat(CAKUPAN.tulis, 5);
    assert.equal(p.sisaDetik(CAKUPAN.semua), 0);
    assert.equal(p.sisaDetik(CAKUPAN.semua, CAKUPAN.tulis), 5);
    p.catat(CAKUPAN.semua, 20);
    assert.equal(p.sisaDetik(CAKUPAN.semua, CAKUPAN.tulis), 20);
  });

  it('tenggat yang lebih pendek tidak menggantikan yang lebih panjang', () => {
    const w = buatWaktu();
    const p = penyimpan(w);
    p.catat(CAKUPAN.tulis, 60);
    p.catat(CAKUPAN.tulis, 2);
    assert.equal(p.sisaDetik(CAKUPAN.tulis), 60);
  });

  it('per sesi: ganti akun atau keluar tidak mewariskan tenggat', () => {
    const w = buatWaktu();
    const p = penyimpan(w);
    p.catat(CAKUPAN.semua, 60);
    w.sesi = 2;
    assert.equal(p.sisaDetik(CAKUPAN.semua), 0);
    p.catat(CAKUPAN.semua, 3);
    assert.equal(p.sisaDetik(CAKUPAN.semua), 3);
  });

  it('pelanggan diberi tahu saat tenggat tercatat', () => {
    const w = buatWaktu();
    const p = penyimpan(w);
    let n = 0;
    const lepas = p.langgan(() => { n += 1; });
    p.catat(CAKUPAN.tulis, 2);
    assert.equal(n, 1);
    lepas();
    p.catat(CAKUPAN.tulis, 50);
    assert.equal(n, 1);
  });
});

describe('tenggat dipakai bersama oleh jalur otomatis, manual, dan POST', () => {
  const bersih = () => { penyimpanTenggat.bersihkan(); };

  it('429 pada GET menahan GET berikutnya (manual maupun otomatis) tanpa menyentuh server', async () => {
    bersih();
    let jumlah = 0;
    const klien = { get: async () => { jumlah += 1; throw galatHttp(429, { msg: 'Terlalu cepat.' }, { 'retry-after': '90' }); } };
    await assert.rejects(ambilTren(klien, 7), (g) => g.info.tunggu === 90 && g.pesanPengguna === 'Terlalu cepat.');
    assert.equal(jumlah, 1);
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.semua) >= 89);
    // Layar lain dan jalur manual ("Coba lagi" memanggil fungsi yang sama) tertahan.
    await assert.rejects(ambilRingkasan(klien), (g) => g.info.tunggu >= 89 && /Coba lagi dalam \d+ detik/.test(g.pesanPengguna));
    await assert.rejects(ambilPerhatian(klien, { jenis: 'tinggi' }));
    await assert.rejects(ambilRiwayat(klien, 4021));
    assert.equal(jumlah, 1);
    // Jeda ulang otomatis mengikuti sisa tenggat yang sama.
    await ambilTren(klien, 7).catch((g) => {
      assert.ok(jedaUlang(0, g) >= 89_000);
      // Jeda panjang tidak dijadwalkan sebagai ulang otomatis (pencatat waktu TanStack tidak dibatalkan saat dilepas).
      assert.equal(ulangiMuat(0, g), false);
    });
    bersih();
  });

  it('tenggat berakhir: permintaan berikutnya sampai ke server lagi', async () => {
    bersih();
    penyimpanTenggat.catat(CAKUPAN.semua, 1);
    const klien = klienTiruan();
    await assert.rejects(ambilTren(klien, 7));
    assert.equal(klien.panggilan.length, 0);
    await new Promise((r) => { setTimeout(r, 1100); });
    await ambilTren(klien, 7);
    assert.equal(klien.panggilan.length, 1);
    bersih();
  });

  it('POST: DASHBOARD_SIBUK menahan POST lintas murid, tetapi tidak menahan GET', async () => {
    bersih();
    const klien = {
      panggilan: 0,
      post: async () => { klien.panggilan += 1; throw galatHttp(503, { msg: 'Sibuk.', kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '3' }); },
      get: async () => ({ data: { data: [], meta: {} } }),
    };
    await assert.rejects(kirimTindakLanjut(klien, 4021, { status: 'SELESAI' }));
    assert.equal(klien.panggilan, 1);
    // Murid lain, jalur yang sama: ditahan tanpa menyentuh server.
    await assert.rejects(kirimTindakLanjut(klien, 9999, { status: 'SELESAI' }), (g) => {
      const info = bacaGalatTulis(g);
      assert.equal(info.hasilTidakPasti, false);
      assert.ok(info.tunggu >= 2 && info.tunggu <= 3);
      assert.equal(info.pesan, PESAN_SIBUK);
      return true;
    });
    assert.equal(klien.panggilan, 1);
    // Membaca tetap boleh.
    await ambilTren(klien, 7);
    bersih();
  });

  it('POST 429 juga mencatat tenggat dan menahan GET maupun POST', async () => {
    bersih();
    const klien = {
      panggilan: 0,
      post: async () => { klien.panggilan += 1; throw galatHttp(429, {}, { 'retry-after': '120' }); },
      get: async () => { throw new Error('GET tidak boleh dipanggil'); },
    };
    await assert.rejects(kirimTindakLanjut(klien, 4021, { status: 'SELESAI' }));
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.semua) >= 119);
    await assert.rejects(kirimTindakLanjut(klien, 4021, { status: 'SELESAI' }));
    assert.equal(klien.panggilan, 1);
    await assert.rejects(ambilTren(klien, 7), (g) => g.info.tunggu >= 119);
    bersih();
  });

  it('tenggat dari sesi lama tidak berlaku sesudah keluar atau ganti akun', async () => {
    bersih();
    penyimpanTenggat.catat(CAKUPAN.semua, 600);
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.semua) > 0);
    penyimpanKunciHasilTidakPasti.bersihkan();
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.semua), 0);
    const klien = klienTiruan();
    await ambilTren(klien, 7);
    assert.equal(klien.panggilan.length, 1);
    bersih();
  });

  it('batas halaman riwayat dan limit bawaan', async () => {
    bersih();
    const klien = klienTiruan();
    await ambilRiwayat(klien, 1, { halaman: 5000 });
    await ambilRiwayat(klien, 1, { halaman: 0 });
    await ambilRiwayat(klien, 1);
    assert.deepEqual(klien.panggilan.map((p) => p.params), [
      { limit: LIMIT_RIWAYAT, halaman: 1000 }, { limit: LIMIT_RIWAYAT, halaman: 1 }, { limit: LIMIT_RIWAYAT, halaman: 1 },
    ]);
    assert.equal(LIMIT_RIWAYAT, 10);
  });
});

describe('jawaban sesi lama tidak memasang tenggat sesi baru (temuan 13)', () => {
  const tunda = () => { let lepas; const janji = new Promise((resolve, tolak) => { lepas = { resolve, tolak }; }); return { janji, ...lepas }; };

  it('429 GET dari sesi lama yang tiba sesudah ganti akun diabaikan', async () => {
    penyimpanTenggat.bersihkan();
    const t = tunda();
    const klien = { get: () => t.janji };
    const hasil = ambilTren(klien, 7);
    penyimpanKunciHasilTidakPasti.bersihkan(); // akun berganti
    t.tolak(galatHttp(429, {}, { 'retry-after': '90' }));
    await assert.rejects(hasil);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.semua, CAKUPAN.tulis), 0);
    // Akun baru tidak tertahan.
    const baru = klienTiruan();
    await ambilTren(baru, 7);
    assert.equal(baru.panggilan.length, 1);
  });

  it('429 POST dan 503 sibuk dari sesi lama diabaikan; dari sesi yang sama tetap tercatat (kontrol positif)', async () => {
    penyimpanTenggat.bersihkan();
    const tulis = (jawab) => {
      const t = tunda();
      const klien = { post: () => t.janji };
      const hasil = kirimTindakLanjut(klien, 4021, { status: 'SELESAI' });
      return { hasil, ...t, jawab };
    };
    const a = tulis();
    const b = tulis();
    penyimpanKunciHasilTidakPasti.bersihkan();
    a.tolak(galatHttp(429, {}, { 'retry-after': '90' }));
    b.tolak(galatHttp(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '30' }));
    await assert.rejects(a.hasil);
    await assert.rejects(b.hasil);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.semua, CAKUPAN.tulis), 0);
    // Kontrol positif: jawaban yang sama tetapi dari sesi saat ini mencatat tenggat.
    const c = tulis();
    c.tolak(galatHttp(429, {}, { 'retry-after': '90' }));
    await assert.rejects(c.hasil);
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.semua) >= 89);
    penyimpanTenggat.bersihkan();
    const d = tulis();
    d.tolak(galatHttp(503, { kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '30' }));
    await assert.rejects(d.hasil);
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.tulis) >= 29);
    penyimpanTenggat.bersihkan();
  });

  it('akhiriSesi mengosongkan tenggat dan melepas langganan', () => {
    const p = buatPenyimpanTenggat({ sesi: () => 1, sekarang: () => 0 });
    let n = 0;
    p.langgan(() => { n += 1; });
    p.catat(CAKUPAN.semua, 60);
    assert.equal(n, 1);
    p.akhiriSesi();
    assert.equal(p.sisaDetik(CAKUPAN.semua), 0);
    assert.equal(n, 2, 'pelanggan diberi tahu sekali lagi saat sesi berakhir');
    p.catat(CAKUPAN.semua, 60);
    assert.equal(n, 2, 'langganan sudah dilepas');
  });

  it('pencatatan dengan nomor sesi usang ditolak oleh penyimpan', () => {
    const w = { sesi: 1 };
    const p = buatPenyimpanTenggat({ sesi: () => w.sesi, sekarang: () => 0 });
    w.sesi = 2;
    assert.equal(p.catat(CAKUPAN.semua, 60, 1), false);
    assert.equal(p.sisaDetik(CAKUPAN.semua), 0);
    assert.equal(p.catat(CAKUPAN.semua, 60, 2), true);
  });
});

describe('jeda panjang tidak meninggalkan pencatat waktu (temuan 15)', () => {
  const timeout = () => process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length;

  it('429 dengan Retry-After 90 detik tidak dijadwalkan sebagai ulang otomatis', () => {
    assert.equal(JEDA_OTOMATIS_MAKS_DETIK, 5);
    const lama = { info: bacaGalat(galatHttp(429, {}, { 'retry-after': '90' })) };
    const pendek = { info: bacaGalat(galatHttp(429, {}, { 'retry-after': '3' })) };
    assert.equal(ulangiMuat(0, lama), false);
    assert.equal(ulangiMuat(0, pendek), true);
    assert.equal(ulangiMuat(0, { info: bacaGalat(new Error('x')) }), true);
  });

  it('dengan opsi produksi dan observer nyata, tidak ada pencatat waktu tersisa sesudah dilepas dan cache dibersihkan', async () => {
    penyimpanTenggat.bersihkan();
    const dasar = timeout();
    const klien = new QueryClient();
    let panggilan = 0;
    const http = { get: async () => { panggilan += 1; throw galatHttp(429, {}, { 'retry-after': '90' }); } };
    const pengamat = new QueryObserver(klien, { queryKey: ['kepala-sekolah', 7, 'tren', 7], queryFn: () => ambilTren(http, 7), ...OPSI_KUERI, gcTime: Infinity });
    const lepas = pengamat.subscribe(() => {});
    for (let i = 0; i < 50 && pengamat.getCurrentResult().status === 'pending'; i += 1) await new Promise((r) => { setTimeout(r, 10); });
    assert.equal(pengamat.getCurrentResult().status, 'error');
    assert.equal(panggilan, 1, 'tidak diulang otomatis');
    lepas();
    pengamat.destroy();
    klien.clear();
    await new Promise((r) => { setTimeout(r, 20); });
    assert.ok(timeout() <= dasar, `pencatat waktu tersisa: ${timeout() - dasar}`);
    penyimpanTenggat.bersihkan();
  });
});

describe('503 DASHBOARD_SIBUK pada bacaan berat PMB (tinjauan K3)', () => {
  const sibuk = (detik = 30) => galatHttp(503, { kode: 'DASHBOARD_SIBUK', msg: 'Sibuk.' }, { 'retry-after': String(detik) });
  const klienGagal = (galat) => ({ get: async () => { throw galat; }, post: async () => ({ data: { data: { id: 1 }, meta: {} } }) });

  it('dicatat ke cakupan PMB (bacaan), bukan cakupan tulis; penulisan tindak lanjut tidak terkunci', async () => {
    penyimpanTenggat.bersihkan();
    await assert.rejects(ambilPmb(klienGagal(sibuk(30))));
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.pmb) > 0);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.tulis), 0);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.semua), 0);
    // Menulis tindak lanjut murid tetap dikirim.
    const tulis = await kirimTindakLanjut(klienGagal(sibuk()), 4021, { status: 'SELESAI' });
    assert.equal(tulis.data.id, 1);
    penyimpanTenggat.bersihkan();
  });

  it('selama tenggat PMB, bacaan PMB berikutnya tidak mengirim permintaan; bacaan lain tetap jalan', async () => {
    penyimpanTenggat.bersihkan();
    await assert.rejects(ambilPmb(klienGagal(sibuk(30))));
    const k = klienTiruan(() => ({ data: { data: null, meta: {} } }));
    await assert.rejects(ambilPmb(k), (e) => e.info?.tunggu > 0 && e.info.status === 429);
    assert.equal(k.panggilan.length, 0);
    await ambilRingkasan(klienTiruan(() => ({ data: { data: {}, meta: {} } })));
    penyimpanTenggat.bersihkan();
  });

  it('bacaan lain yang menerima 503 sibuk tidak lagi mengunci penulisan tindak lanjut', async () => {
    penyimpanTenggat.bersihkan();
    await assert.rejects(ambilRingkasan(klienGagal(sibuk(30))));
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.tulis), 0);
    penyimpanTenggat.bersihkan();
  });

  it('penulisan yang menerima 503 sibuk tetap mengunci penulisan (perilaku lama)', async () => {
    penyimpanTenggat.bersihkan();
    await assert.rejects(kirimTindakLanjut({ post: async () => { throw sibuk(20); } }, 4021, { status: 'SELESAI' }));
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.tulis) > 0);
    assert.equal(penyimpanTenggat.sisaDetik(CAKUPAN.pmb), 0);
    penyimpanTenggat.bersihkan();
  });

  it('429 pada PMB tetap tenggat bersama semua bacaan', async () => {
    penyimpanTenggat.bersihkan();
    await assert.rejects(ambilPmb(klienGagal(galatHttp(429, {}, { 'retry-after': '20' }))));
    assert.ok(penyimpanTenggat.sisaDetik(CAKUPAN.semua) > 0);
    penyimpanTenggat.bersihkan();
  });
});

