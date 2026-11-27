// Permintaan ke server: apa yang dikirim, apa yang dianggap sukses, dan galat mana yang berarti "belum tentu".
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN_DATA_BERUBAH,
  PESAN_HASIL_TIDAK_PASTI,
  ambilVersiAplikasi,
  bacaGalatSimpan,
  kirimVersiPlatform,
} from './permintaanVersiAplikasi.js';
import { buatServerTiruanVersi } from './serverTiruanVersi.js';
import { PESAN_LAYANAN_BELUM_TERSEDIA, klasifikasiHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';

const URL_ANDROID = 'https://play.google.com/store/apps/details?id=com.mobile_abseninaja';

const tersimpan = (ubah = {}) => ({
  platform: 'android',
  versi_terbaru: '3.0.0',
  kode_build_terbaru: 300,
  kode_build_minimum: 100,
  url_unduh: URL_ANDROID,
  pesan: null,
  diubah_oleh: 1,
  diubah_pada: '2026-11-28T03:00:00.000Z',
  ...ubah,
});
const ios = {
  platform: 'ios', versi_terbaru: null, kode_build_terbaru: null, kode_build_minimum: null, url_unduh: null,
  pesan: null, diubah_oleh: null, diubah_pada: null,
};
const badan = {
  versi_terbaru: '3.1.0', kode_build_terbaru: 310, kode_build_minimum: 300, url_unduh: URL_ANDROID, pesan: null,
};
const galatHttp = (status, data) => Object.assign(new Error('http'), { response: { status, data } });
const putus = () => new Error('Network Error');

const klien = ({ get, put } = {}) => {
  const catatan = [];
  return {
    catatan,
    get: async (jalur) => {
      catatan.push(['get', jalur]);
      return get ? get() : { data: { data: { android: tersimpan(), ios } } };
    },
    put: async (jalur, isi) => {
      catatan.push(['put', jalur, isi]);
      return put ? put() : { data: { msg: 'Versi aplikasi berhasil disimpan.', data: tersimpan({ ...badan }) } };
    },
  };
};

const lempar = (galat) => () => { throw galat; };
const tangkap = async (janji) => {
  try { await janji; } catch (err) { return err; }
  return assert.fail('seharusnya melempar');
};

describe('muat versi aplikasi', () => {
  it('mengembalikan kedua platform', async () => {
    const k = klien();
    const data = await ambilVersiAplikasi(k);
    assert.equal(data.android.kode_build_minimum, 100);
    assert.equal(data.ios.kode_build_minimum, null);
    assert.deepEqual(k.catatan, [['get', '/api/v1/super-admin/versi-aplikasi']]);
  });

  it('rute belum ada di backend lama diberi pesan jelas, bukan data kosong', async () => {
    const err = await tangkap(ambilVersiAplikasi(klien({ get: lempar(galatHttp(404, { error: 'Endpoint not found' })) })));
    assert.equal(err.pesanPengguna, PESAN_LAYANAN_BELUM_TERSEDIA);
  });

  it('200 berbadan asing atau separuh ditolak', async () => {
    for (const data of ['<html></html>', {}, { data: {} }, { data: { android: tersimpan() } },
      { data: { android: { platform: 'android' }, ios } }]) {
      const err = await tangkap(ambilVersiAplikasi(klien({ get: () => ({ data }) })));
      assert.ok(err.pesanPengguna, JSON.stringify(data));
    }
  });

  it('galat server membaca msg lalu message; teks 403 yang memuat sapaan diganti', async () => {
    const pesan = async (galat) => (await tangkap(ambilVersiAplikasi(klien({ get: lempar(galat) })))).pesanPengguna;
    assert.equal(await pesan(galatHttp(500, { msg: 'Dari msg.', message: 'Dari message.' })), 'Dari msg.');
    assert.equal(await pesan(galatHttp(500, { message: 'Dari message.' })), 'Dari message.');
    const ditolak = await pesan(galatHttp(403, { msg: 'Forbidden: Anda tidak memiliki akses yang diperlukan' }));
    assert.doesNotMatch(ditolak, /Anda/);
    assert.match(ditolak, /super admin/);
    assert.ok(await pesan(putus()));
  });
});

describe('simpan satu platform', () => {
  const kirim = (k, ubah = {}) => kirimVersiPlatform(k, { platform: 'android', badan, dasar: tersimpan(), ...ubah });

  it('memeriksa data terbaru, lalu mengirim PUT ke platform itu saja', async () => {
    const k = klien();
    const hasil = await kirim(k);
    assert.deepEqual(k.catatan, [
      ['get', '/api/v1/super-admin/versi-aplikasi'],
      ['put', '/api/v1/super-admin/versi-aplikasi/android', { ...badan, diubah_pada_diharapkan: tersimpan().diubah_pada }],
    ]);
    assert.equal(hasil.data.kode_build_minimum, 300);
    assert.equal(hasil.pesan, 'Versi aplikasi berhasil disimpan.');
  });

  it('data server sudah berubah sejak formulir dibuka: tidak ada PUT', async () => {
    // Admin lain sudah menurunkan minimum; isian lama tidak boleh menaikkannya kembali tanpa konfirmasi.
    const turun = tersimpan({ kode_build_minimum: 1, diubah_pada: '2026-11-28T04:00:00.000Z' });
    const k = klien({ get: () => ({ data: { data: { android: turun, ios } } }) });
    const err = await tangkap(kirim(k));
    assert.equal(k.catatan.filter(([m]) => m === 'put').length, 0);
    assert.equal(err.message, PESAN_DATA_BERUBAH);
    assert.equal(err.dataTerbaru.android.kode_build_minimum, 1);
    assert.equal(klasifikasiHasilTidakPasti(err).hasilTidakPasti, false);
    assert.equal(bacaGalatSimpan(err).pesan, PESAN_DATA_BERUBAH);
  });

  it('PUT memuat diubah_pada pijakan apa adanya, atau null bila platform belum diatur', async () => {
    for (const [platform, penanda] of [['android', '2026-11-28T03:00:00.000Z'], ['ios', null]]) {
      const dasar = platform === 'android' ? tersimpan() : ios;
      const server = buatServerTiruanVersi({ android: tersimpan(), ios });
      await kirimVersiPlatform(server, {
        platform, dasar, badan: { ...badan, kode_build_minimum: platform === 'android' ? 300 : 1 },
      });
      const [, , terkirim] = server.catatan.at(-1);
      assert.ok(Object.hasOwn(terkirim, 'diubah_pada_diharapkan'), platform);
      assert.equal(terkirim.diubah_pada_diharapkan, penanda);
    }
  });

  it('perubahan platform lain tidak menghalangi', async () => {
    const k = klien({
      get: () => ({ data: { data: { android: tersimpan(), ios: { ...ios, platform: 'ios' } } } }),
    });
    await kirim(k);
    assert.equal(k.catatan.at(-1)[0], 'put');
  });

  it('pemeriksaan gagal (putus jaringan): tidak terkirim dan dinyatakan belum terkirim', async () => {
    const k = klien({ get: lempar(putus()) });
    const err = await tangkap(kirim(k));
    assert.equal(k.catatan.filter(([m]) => m === 'put').length, 0);
    const info = bacaGalatSimpan(err);
    assert.equal(info.hasilTidakPasti, false);
    assert.match(info.pesan, /belum dikirim/i);
  });

  it('PUT tanpa jawaban atau 5xx: hasil belum pasti dengan pesan tetap', async () => {
    for (const galat of [putus(), galatHttp(500, { msg: 'Terjadi kesalahan pada server.' }), galatHttp(502, '<html>')]) {
      const err = await tangkap(kirim(klien({ put: lempar(galat) })));
      const info = bacaGalatSimpan(err);
      assert.equal(info.hasilTidakPasti, true);
      assert.equal(info.pesan, PESAN_HASIL_TIDAK_PASTI);
    }
  });

  it('200 tanpa data platform itu bukan bukti tersimpan', async () => {
    for (const data of ['<html></html>', {}, { data: ios }, { data: { ...ios, platform: 'android' } }]) {
      const err = await tangkap(kirim(klien({ put: () => ({ data }) })));
      assert.equal(bacaGalatSimpan(err).hasilTidakPasti, true, JSON.stringify(data));
    }
  });
});

describe('galat simpan', () => {
  it('400 menampilkan msg server di dekat isian yang disebut', () => {
    const info = bacaGalatSimpan(galatHttp(400, {
      success: false, msg: 'url_unduh wajib diisi.', message: 'lain', kode: 'DATA_TIDAK_VALID',
    }));
    assert.deepEqual(info, {
      hasilTidakPasti: false, kode: 'DATA_TIDAK_VALID', pesan: 'url_unduh wajib diisi.',
      bidang: { url_unduh: 'url_unduh wajib diisi.' }, muatUlang: false,
    });
  });

  it('URUTAN_VERSI_MINIMUM menempel pada minimum dan meminta data dimuat ulang', () => {
    const pesan = 'kode_build_minimum hanya boleh dinaikkan sampai kode_build_terbaru yang sudah tersimpan (300).';
    const info = bacaGalatSimpan(galatHttp(400, { msg: pesan, kode: 'URUTAN_VERSI_MINIMUM' }));
    assert.equal(info.pesan, pesan);
    assert.deepEqual(info.bidang, { kode_build_minimum: pesan });
    assert.equal(info.muatUlang, true);
  });

  it('message dipakai bila msg tidak ada; 403 dan 404 backend lama memakai teks sendiri', () => {
    assert.equal(bacaGalatSimpan(galatHttp(400, { message: 'Hanya message.' })).pesan, 'Hanya message.');
    assert.doesNotMatch(bacaGalatSimpan(galatHttp(403, { msg: 'Forbidden: Anda tidak' })).pesan, /Anda/);
    assert.equal(bacaGalatSimpan(galatHttp(404, { error: 'Endpoint not found' })).pesan, PESAN_LAYANAN_BELUM_TERSEDIA);
    assert.ok(bacaGalatSimpan(galatHttp(400, {})).pesan);
  });
});
