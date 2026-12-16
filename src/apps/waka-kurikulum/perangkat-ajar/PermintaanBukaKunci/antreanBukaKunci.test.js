// Aturan murni antrean permintaan buka kunci (K11, operasional.MD 70.3 dan 70.4).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ambilAntrean, badanTolak, cocokCari, paramsAntrean, ulangAntrean, uraiGalatAntrean, uraiGalatKeputusan,
  URL_ANTREAN, urlSetujui, urlTolak,
} from './antreanBukaKunci.js';

const galat = (status, data = {}) => Object.assign(new Error(String(status)), { response: { status, data } });
const jaringan = () => new Error('Network Error');

describe('rute dan permintaan', () => {
  it('keputusan memakai rute setujui/tolak yang terikat ID permintaan', () => {
    assert.equal(URL_ANTREAN, '/api/v1/waka-kurikulum/perangkat-ajar/permintaan-buka-kunci');
    assert.equal(urlSetujui('p-1'), `${URL_ANTREAN}/p-1/setujui`);
    assert.equal(urlTolak('p-1'), `${URL_ANTREAN}/p-1/tolak`);
  });

  it('paginasi server: halaman mulai 1 dan limit selalu dikirim', () => {
    assert.deepEqual(paramsAntrean({ semesterId: 's-1', page: 2, rowsPerPage: 10 }), { semester_ajaran_id: 's-1', page: 3, limit: 10 });
  });

  it('satu GET per muat, berapa pun jumlah barisnya', async () => {
    for (const n of [0, 1, 25]) {
      const panggilan = [];
      const http = {
        get: async (...a) => {
          panggilan.push(a);
          return { data: { data: Array.from({ length: n }, (_, i) => ({ id: `p-${i}` })), meta: { total: 40 } } };
        },
      };
      const hasil = await ambilAntrean(http, { page: 1, limit: 25 });
      assert.equal(panggilan.length, 1);
      assert.equal(hasil.list.length, n);
      assert.equal(hasil.total, 40);
    }
  });

  it('jawaban tanpa daftar atau meta tidak membuat angka karangan', async () => {
    const hasil = await ambilAntrean({ get: async () => ({ data: {} }) }, {});
    assert.deepEqual(hasil, { list: [], total: 0 });
  });

  it('catatan tolak dipangkas; kosong tidak dikirim', () => {
    assert.deepEqual(badanTolak('  Belum bisa  '), { catatan: 'Belum bisa' });
    assert.deepEqual(badanTolak('   '), {});
    assert.deepEqual(badanTolak(''), {});
  });

  it('pencarian mencocokkan guru, mapel, kelas, jenis, dan alasan', () => {
    const butir = {
      guru: { nama: 'Dewi Kartika' }, mapel: { nama: 'Matematika' }, kelas: { nama: 'VII A' },
      jenis: { label: 'Alur Tujuan Pembelajaran' }, alasan: 'Sakit',
    };
    for (const kata of ['dewi', 'MATEMATIKA', 'vii a', 'alur', 'sakit', '  ']) assert.equal(cocokCari(butir, kata), true, kata);
    assert.equal(cocokCari(butir, 'fisika'), false);
    assert.equal(cocokCari({}, 'fisika'), false);
  });
});

describe('galat memuat antrean', () => {
  it('404 tanpa kode = server belum punya K11, bukan galat mentah', () => {
    const r = uraiGalatAntrean(galat(404, { msg: 'Not Found' }));
    assert.equal(r.jenis, 'belum_tersedia');
    assert.equal(r.bisaCobaLagi, false);
    assert.match(r.pesan, /belum tersedia/);
    assert.doesNotMatch(r.pesan, /Not Found/);
  });

  it('401, 403, 422, 429, 500, dan jaringan punya pesan sendiri', () => {
    assert.match(uraiGalatAntrean(galat(401)).pesan, /Sesi berakhir/);
    assert.match(uraiGalatAntrean(galat(403)).pesan, /tidak memiliki akses/);
    assert.equal(uraiGalatAntrean(galat(403)).bisaCobaLagi, false);
    assert.equal(uraiGalatAntrean(galat(422, { msg: 'Halaman tidak valid' })).pesan, 'Halaman tidak valid');
    assert.match(uraiGalatAntrean(galat(429)).pesan, /Terlalu banyak/);
    assert.match(uraiGalatAntrean(galat(500, { msg: 'ECONNREFUSED' })).pesan, /belum bisa dimuat/);
    assert.match(uraiGalatAntrean(jaringan()).pesan, /jaringan/);
  });

  it('4xx tidak diulang otomatis; jaringan dan 5xx paling banyak dua kali', () => {
    for (const s of [401, 403, 404, 422, 429]) assert.equal(ulangAntrean(0, galat(s)), false, String(s));
    assert.equal(ulangAntrean(0, galat(503)), true);
    assert.equal(ulangAntrean(1, jaringan()), true);
    assert.equal(ulangAntrean(2, jaringan()), false);
  });
});

describe('galat keputusan', () => {
  const uji = (status, data) => uraiGalatKeputusan(galat(status, data));

  it('409: tiap kode kontrak punya pesan, menutup dialog, dan memuat ulang', () => {
    const kasus = [
      [{ kode: 'PERMINTAAN_TIDAK_MENUNGGU' }, /sudah diputuskan atau dibatalkan/],
      [{ kode: 'PERMINTAAN_DITUTUP_SISTEM', ditutup_sistem: 'PENGAMPU_BERUBAH' }, /pengampu/],
      [{ kode: 'PERMINTAAN_DITUTUP_SISTEM', ditutup_sistem: 'KELAS_BERUBAH' }, /kelas/],
      [{ kode: 'SEMESTER_ARSIP' }, /diarsipkan/],
      [{ kode: 'BUKA_KUNCI_TIDAK_BERLAKU' }, /tidak berlaku/],
      [{ kode: 'KODE_BARU' }, /sudah berubah/],
    ];
    for (const [data, pola] of kasus) {
      const r = uji(409, data);
      assert.match(r.pesan, pola, data.kode);
      assert.equal(r.tutup, true);
      assert.equal(r.muatUlang, true);
    }
  });

  it('404 berkode: kartu hilang; 404 tanpa kode: belum tersedia', () => {
    assert.match(uji(404, { kode: 'TIDAK_DITEMUKAN' }).pesan, /tidak ditemukan/);
    assert.equal(uji(404, { kode: 'TIDAK_DITEMUKAN' }).tutup, true);
    assert.match(uji(404, {}).pesan, /belum tersedia/);
  });

  it('422 memakai pesan server dan dialog tetap terbuka', () => {
    const r = uji(422, { msg: 'Batas waktu buka kunci harus setelah waktu sekarang' });
    assert.equal(r.pesan, 'Batas waktu buka kunci harus setelah waktu sekarang');
    assert.equal(r.tutup, false);
  });

  it('429, 401, 403: dialog tetap terbuka, tanpa muat ulang', () => {
    for (const [s, pola] of [[429, /Terlalu banyak/], [401, /Sesi berakhir/], [403, /tidak memiliki akses/]]) {
      const r = uji(s, {});
      assert.match(r.pesan, pola);
      assert.equal(r.tutup, false);
      assert.equal(r.muatUlang, false);
    }
  });

  it('jaringan dan 5xx: hasil belum pasti, daftar dimuat ulang', () => {
    for (const r of [uraiGalatKeputusan(jaringan()), uji(500, { msg: 'boom' })]) {
      assert.equal(r.muatUlang, true);
      assert.equal(r.tutup, false);
      assert.doesNotMatch(r.pesan, /boom|Network Error/);
    }
  });
});
