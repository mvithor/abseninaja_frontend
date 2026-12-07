// Daftar rekap: satu GET per tahun, pengelompokan semester, dan keadaan memuat, kosong, serta galat.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  daftar, galatHttp, muatArsip, pasang, TA_AKTIF, TA_LALU, TAHUN, tunggu,
} from './ujiArsip.js';

const URL_DAFTAR = '/api/v1/guru/arsip/rekap';
const ok = (data) => ({ data });

let m;
before(async () => { m = await muatArsip(); });

describe('daftar rekap', () => {
  it('memuat dulu, lalu satu GET tanpa parameter dengan dua semester dan tiga tombol per offering', async () => {
    const h = pasang(m, () => ok(daftar()));
    assert.equal(h.semua('CircularProgress').length, 1);
    await tunggu();

    assert.deepEqual(h.permintaan.map((p) => [p.url, p.cfg.params]), [[URL_DAFTAR, undefined]]);
    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
    const teks = h.teks();
    assert.ok(teks.indexOf('Semester Ganjil') < teks.indexOf('Matematika'));
    assert.ok(teks.indexOf('Matematika') < teks.indexOf('Semester Genap'));
    assert.ok(teks.indexOf('Semester Genap') < teks.indexOf('Fisika'));
    assert.match(teks, /MTK-XI1/);
    assert.doesNotMatch(teks, /null/);
    assert.deepEqual(h.tombolUnduh().map(h.teksTombol), ['Jurnal', 'Absensi', 'Nilai', 'Jurnal', 'Absensi', 'Nilai']);
  });

  it('tersedia false: tombol nonaktif, ada keterangan tertulis, dan nama aksesibelnya menyebutnya', async () => {
    const h = pasang(m, () => ok(daftar()));
    await tunggu();

    const [jurnal, , nilai] = h.tombolUnduh();
    assert.equal(jurnal.props.disabled, false);
    assert.equal(nilai.props.disabled, true);
    assert.match(nilai.props['aria-label'], /belum ada data/);
    assert.match(h.teks(), /Belum ada data: Nilai/);
  });

  it('ganti tahun mengirim satu GET berparameter; kembali ke tahun awal tidak meminta ulang', async () => {
    const h = pasang(m, (_u, cfg) => ok(daftar(cfg.params
      ? { tahun_ajaran_dipilih: TA_LALU, data: [] }
      : {})));
    await tunggu();

    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();
    assert.deepEqual(h.permintaan.map((p) => p.cfg.params), [undefined, { tahun_ajaran_id: TA_LALU }]);
    assert.equal(h.pilihanTahun().props.value, TA_LALU);
    assert.match(h.teks(), /Tidak ada penugasan mengajar pada tahun ajaran ini/);
    assert.equal(h.tombolUnduh().length, 0);

    h.pilihanTahun().props.onChange({ target: { value: TA_AKTIF } });
    h.teks();
    await tunggu();
    assert.equal(h.permintaan.length, 2);
    assert.equal(h.tombolUnduh().length, 6);
  });

  it('tanpa penugasan sama sekali: kalimat kosong, tanpa pemilih tahun', async () => {
    const h = pasang(m, () => ok({ tahun_ajaran: [], tahun_ajaran_dipilih: null, data: [] }));
    await tunggu();

    assert.match(h.teks(), /Belum ada penugasan mengajar, jadi belum ada rekap/);
    assert.equal(h.pilihanTahun(), null);
    assert.equal(h.tombolUnduh().length, 0);
  });

  it('galat jaringan: pesan menetap dengan Coba lagi yang memuat ulang', async () => {
    const h = pasang(m, (_u, _c, ke) => (ke === 1 ? new Error('Network Error') : ok(daftar())));
    await tunggu();

    assert.match(h.teks(), /Gagal terhubung ke server/);
    h.tombol('Coba lagi').props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 2);
    assert.equal(h.tombolUnduh().length, 6);
  });

  it('403: menampilkan pesan server tanpa tombol coba lagi', async () => {
    const h = pasang(m, () => galatHttp(403, { msg: 'Akses hanya untuk guru aktif.' }));
    await tunggu();

    assert.match(h.teks(), /Akses hanya untuk guru aktif\./);
    assert.equal(h.tombol('Coba lagi'), null);
  });

  it('404 tahun bukan pilihan: tombol kembali ke tahun bawaan memuat ulang tanpa parameter', async () => {
    const h = pasang(m, (_u, cfg) => (cfg.params
      ? galatHttp(404, { message: 'Rekap tidak ditemukan.', kode: 'TIDAK_DITEMUKAN' })
      : ok(daftar())));
    await tunggu();

    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();
    assert.match(h.teks(), /Tahun ajaran itu tidak tersedia di Arsip/);
    assert.equal(h.semua('MenuItem').length, TAHUN.length, 'pemilih tahun tetap ada saat galat');

    h.tombol('Tampilkan tahun bawaan').props.onClick();
    h.teks();
    await tunggu();
    assert.equal(h.permintaan.at(-1).cfg.params, undefined);
    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
    assert.equal(h.tombolUnduh().length, 6);
  });

  it('server lama tanpa endpoint: disebut belum tersedia', async () => {
    const h = pasang(m, () => galatHttp(404, { error: 'Endpoint not found' }));
    await tunggu();

    assert.match(h.teks(), /belum tersedia di server/);
    assert.doesNotMatch(h.teks(), /Endpoint/);
  });
});
