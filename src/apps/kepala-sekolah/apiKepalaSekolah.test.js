import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DASAR, JALUR, JEDA_BAWAAN_DETIK, PESAN_AUDIT_TIDAK_TERSEDIA, PESAN_BENTUK_ASING, PESAN_HASIL_TIDAK_PASTI, PESAN_MUAT_GAGAL,
  PESAN_SIBUK, PESAN_SIMPAN_GAGAL, PESAN_TANPA_AKSES, PESAN_TERLALU_BANYAK, ambilPerKelas, ambilPerhatian, ambilPmb, ambilRingkasan,
  OPSI_KUERI, OPSI_KUERI_NAMA, ambilRiwayat, ambilTren, bacaGalat, bacaGalatTulis, detikTunggu, jedaUlang, kirimTindakLanjut, kunciDaftarPerhatian, kunciKepsek,
  kunciPerKelas, kunciPerhatian, kunciPmb, kunciRingkasan, kunciRiwayat, kunciRiwayatMurid, kunciTren, pesanGalatKueri, ulangiMuat,
} from './apiKepalaSekolah.js';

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
    assert.equal(detikTunggu({ 'retry-after': 'Wed, 21 Oct 2026 07:28:00 GMT' }), 2);
    assert.equal(detikTunggu({ 'retry-after': '-3' }), 2);
  });

  it('dibatasi 1 sampai 60 detik', () => {
    assert.equal(detikTunggu({ 'retry-after': '0' }), 1);
    assert.equal(detikTunggu({ 'retry-after': '3600' }), 60);
    assert.equal(detikTunggu({ 'retry-after': '1.2' }), 2);
  });
});

describe('membaca galat', () => {
  it('503 DASHBOARD_SIBUK: pesan baku, tunggu dari header', () => {
    const info = bacaGalat(galatHttp(503, { msg: 'Sistem sedang sibuk, coba lagi sebentar.', kode: 'DASHBOARD_SIBUK' }, { 'retry-after': '2' }));
    assert.equal(info.sibuk, true);
    assert.equal(info.tunggu, 2);
    assert.equal(info.pesan, PESAN_SIBUK);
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
    assert.equal(info.pesan, PESAN_TERLALU_BANYAK);
    assert.equal(bacaGalat(galatHttp(429, {})).tunggu, 2);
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
    const audit = bacaGalatTulis(galatHttp(503, { msg: 'Audit akses sementara tidak tersedia.', kode: 'AUDIT_DASHBOARD_TIDAK_TERSEDIA' }));
    assert.equal(audit.hasilTidakPasti, false);
    assert.match(audit.pesan, /Coba lagi nanti\.$/);
  });

  it('putus jaringan dan 5xx lain: hasil belum pasti', () => {
    assert.equal(bacaGalatTulis(new Error('Network Error')).hasilTidakPasti, true);
    assert.equal(bacaGalatTulis(new Error('Network Error')).pesan, PESAN_HASIL_TIDAK_PASTI);
    assert.equal(bacaGalatTulis(galatHttp(500, { kode: 'DASHBOARD_GAGAL' })).hasilTidakPasti, true);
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
