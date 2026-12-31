// Daftar rekap ekskul: jawaban terlambat, ganti akun pada halaman yang masih terpasang, dan akses yang dicabut.
import { before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import {
  daftarEkskul, ekskul, galatHttp, muatArsipEkskul, pasang, pasangDokumenTiruan, TA_AKTIF, TA_LALU, tertunda, tunggu,
} from './ujiArsip.js';

let m;
before(async () => { m = await muatArsipEkskul(); });
beforeEach(() => {
  pasangDokumenTiruan();
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
});

const buka = (jawab, opsi) => pasang(m, jawab, { props: { sumber: m.sumber.SUMBER_EKSKUL_GURU }, ...opsi });

const gantiAkun = (userId) => {
  m.sesi.penyimpanKunciHasilTidakPasti.bersihkan();
  globalThis.__uji.state = { user: { userId } };
};

describe('daftar rekap ekskul: konteks berganti', () => {
  it('ganti tahun: daftar tahun sebelumnya yang datang belakangan tidak menimpa tahun yang tampil', async () => {
    const lambat = tertunda();
    const h = buka((_u, cfg) => (cfg.params ? lambat.janji : { data: daftarEkskul() }));
    await tunggu();

    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();
    h.pilihanTahun().props.onChange({ target: { value: TA_AKTIF } });
    h.teks();
    await tunggu();
    lambat.selesai({ data: daftarEkskul({ tahun_ajaran_dipilih: TA_LALU, data: [ekskul('e-9', 'ganjil', 'Paskibra')] }) });
    await tunggu();

    assert.match(h.teks(), /Pramuka/);
    assert.doesNotMatch(h.teks(), /Paskibra/);
    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
  });

  it('ganti akun: tahun pilihan, daftar tahun, dan pesan galat akun lama tidak terbawa', async () => {
    const lambat = tertunda();
    const h = buka((url, _cfg, ke) => {
      if (url.endsWith('/jurnal')) return galatHttp(404, new Blob([JSON.stringify({ message: 'Belum ada jurnal.' })]));
      return ke < 4 ? { data: daftarEkskul() } : lambat.janji;
    });
    await tunggu();
    h.pilihanTahun().props.onChange({ target: { value: TA_LALU } });
    h.teks();
    await tunggu();
    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.equal(h.permintaan.length, 3);
    assert.equal(h.semua('AlertOtomatis').length, 1);

    gantiAkun('u-2');
    assert.equal(h.pilihanTahun(), null, 'daftar tahun akun lama tidak ditampilkan');
    assert.deepEqual(h.semua('AlertOtomatis'), []);
    assert.equal(h.tombolUnduh().length, 0);
    await tunggu();
    assert.equal(h.permintaan[3].cfg.params, undefined, 'tahun pilihan akun lama tidak dikirim');

    lambat.selesai({ data: daftarEkskul({ tahun_ajaran_dipilih: TA_AKTIF }) });
    await tunggu();
    assert.equal(h.pilihanTahun().props.value, TA_AKTIF);
  });

  it('akses guru_arsip dicabut: 403 pada daftar menyegarkan persona dan tidak ditawari coba lagi', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(['konteks', 'u-1'], { persona: [{ kode: 'guru_arsip' }] });
    const h = buka(() => galatHttp(403, { msg: 'Akses ditolak' }), { queryClient });
    await tunggu();
    h.teks();
    await tunggu();
    assert.equal(queryClient.getQueryState(['konteks', 'u-1']).isInvalidated, true);
    assert.equal(h.tombol('Coba lagi'), null);
    assert.equal(h.permintaan.length, 1);
  });
});
