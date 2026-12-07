// Bagian "Rekap ekskul" pada halaman Arsip (portal Guru dan Guru Arsip), kontrak backend 32.5.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, renderDangkal } from '../../../utils/ujiKomponen.js';
import {
  daftarEkskul, galatHttp, muatArsipEkskul, pasang, TA_AKTIF, TA_LALU, TAHUN, tunggu,
} from './ujiArsip.js';

const URL_DAFTAR = '/api/v1/guru/arsip/ekskul';
const ok = (data) => ({ data });

let m;
before(async () => { m = await muatArsipEkskul(); });

const buka = (jawab, opsi) => pasang(m, jawab, { props: { sumber: m.sumber.SUMBER_EKSKUL_GURU }, ...opsi });

describe('halaman Arsip', () => {
  it('memuat bagian rekap mapel lalu bagian rekap ekskul yang berdiri sendiri', () => {
    globalThis.__uji = { state: { user: { userId: 'u-1' } } };
    const bagian = cariSemua(renderDangkal(m.halaman.default).render(), (_e, n) => n === 'RekapArsip');
    assert.deepEqual(bagian.map((el) => el.props.sumber), [undefined, m.sumber.SUMBER_EKSKUL_GURU]);
  });
});

describe('daftar rekap ekskul', () => {
  it('satu GET tanpa parameter; kelompok per semester, nama ekskul, tombol Jurnal dan Absensi', async () => {
    const h = buka(() => ok(daftarEkskul()));
    await tunggu();

    assert.deepEqual(h.permintaan.map((p) => [p.url, p.cfg.params]), [[URL_DAFTAR, undefined]]);
    const teks = h.teks();
    assert.match(teks, /Rekap ekskul/);
    assert.ok(teks.indexOf('Semester Ganjil') < teks.indexOf('Pramuka'));
    assert.ok(teks.indexOf('Pramuka') < teks.indexOf('Semester Genap'));
    assert.ok(teks.indexOf('Semester Genap') < teks.indexOf('PMR'));
    assert.doesNotMatch(teks, /undefined|null|Kelas/);
    assert.deepEqual(h.tombolUnduh().map(h.teksTombol), ['Jurnal', 'Absensi', 'Jurnal', 'Absensi']);
    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
    assert.equal(h.pilihanTahun().props.label, 'Tahun ajaran ekskul');
  });

  it('nama aksesibel menyebut jenis, ekskul, semester; tersedia false nonaktif dengan keterangan', async () => {
    const h = buka(() => ok(daftarEkskul()));
    await tunggu();

    const tombol = h.tombolUnduh();
    assert.equal(tombol[0].props['aria-label'], 'Unduh Jurnal ekskul Pramuka semester Ganjil');
    assert.equal(tombol[1].props['aria-label'], 'Unduh Absensi ekskul Pramuka semester Ganjil, belum ada data');
    assert.deepEqual(tombol.map((t) => t.props.disabled), [false, true, false, false]);
    assert.match(h.teks(), /Belum ada data: Absensi\./);
  });

  it('pilihan tahun mengikuti jawaban server bagian ini dan mengirim satu GET per tahun', async () => {
    const h = buka((_u, cfg) => ok(daftarEkskul(cfg.params
      ? { tahun_ajaran_dipilih: TA_LALU, data: [] }
      : { tahun_ajaran_dipilih: TA_LALU })));
    await tunggu();
    assert.equal(h.pilihanTahun().props.value, TA_LALU, 'bawaan dari server, bukan tahun aktif');

    h.pilihanTahun().props.onChange({ target: { value: TA_AKTIF } });
    h.teks();
    await tunggu();
    assert.deepEqual(h.permintaan.map((p) => p.cfg.params), [undefined, { tahun_ajaran_id: TA_AKTIF }]);
    assert.match(h.teks(), /Tidak ada rekap ekskul pada tahun ajaran ini/);
  });

  it('server tanpa rute (404 tanpa kode): bagian ini tidak tampil sama sekali', async () => {
    for (const badan of [{ error: 'Endpoint not found' }, { message: 'Tidak ditemukan' }, '<html></html>']) {
      const h = buka(() => galatHttp(404, badan));
      await tunggu();
      assert.equal(h.pohon(), null, JSON.stringify(badan));
    }
  });

  it('guru tanpa ekskul: satu kalimat tenang, tanpa pemilih tahun dan tanpa galat', async () => {
    const h = buka(() => ok({ tahun_ajaran: [], tahun_ajaran_dipilih: null, data: [] }));
    await tunggu();

    assert.match(h.teks(), /Belum ada rekap ekskul yang dapat diunduh\./);
    assert.equal(h.pilihanTahun(), null);
    assert.equal(h.semua('Alert').length, 0);
    assert.equal(h.tombolUnduh().length, 0);
  });

  it('galat bagian ini tetap di bagian ini: pesan dengan Coba lagi, atau kembali ke tahun bawaan', async () => {
    const h = buka((_u, _c, ke) => (ke === 1 ? galatHttp(500, { message: 'Internal Server Error' }) : ok(daftarEkskul())));
    await tunggu();
    assert.match(h.teks(), /Daftar rekap gagal dimuat/);
    h.tombol('Coba lagi').props.onClick();
    await tunggu();
    assert.equal(h.tombolUnduh().length, 4);

    const t = buka((_u, cfg) => (cfg.params
      ? galatHttp(404, { message: 'Rekap tidak ditemukan.', kode: 'TIDAK_DITEMUKAN' })
      : ok(daftarEkskul())));
    await tunggu();
    t.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    t.teks();
    await tunggu();
    assert.ok(t.tombol('Tampilkan tahun bawaan'));
  });

  it('jawaban berbentuk tidak terduga tidak melempar galat yang menjatuhkan halaman', async () => {
    // `data` berupa teks punya `length` tetapi bukan larik: tanpa pengaman, pengelompokan semester melempar.
    for (const badan of [{ tahun_ajaran: {}, data: {} }, { tahun_ajaran: TAHUN, data: 'rusak' }, '<!doctype html>', null]) {
      const h = buka(() => ok(badan));
      await tunggu();
      assert.doesNotThrow(() => h.teks(), JSON.stringify(badan));
      assert.equal(h.tombolUnduh().length, 0);
    }
  });
});
