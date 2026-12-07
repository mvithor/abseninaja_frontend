// Akses dicabut di tengah sesi: 403 dari Arsip menyegarkan daftar persona (GET /konteks), lalu pagar rute
// mengarahkan sesuai persona terbaru. Galat lain tidak menyentuh sesi.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { QueryClient } from '@tanstack/react-query';
import {
  daftar, galatHttp, muatArsip, OFFERING_MTK, pasang, pasangDokumenTiruan, TA_LALU, tertunda, tunggu,
} from './ujiArsip.js';

let m;
before(async () => { m = await muatArsip(); });

const KONTEKS = ['konteks', 'u-1'];
const klien = () => {
  const queryClient = new QueryClient();
  queryClient.setQueryData(KONTEKS, { persona: [{ kode: 'guru_arsip' }] });
  return queryClient;
};
const konteksBasi = (qc) => qc.getQueryState(KONTEKS).isInvalidated;

describe('403 pada Arsip', () => {
  it('daftar ditolak: persona disegarkan, pesan tampil tanpa tombol ulang', async () => {
    const queryClient = klien();
    const h = pasang(m, () => galatHttp(403, { msg: 'Akses ditolak' }), { queryClient });
    await tunggu();
    assert.match(h.teks(), /Akses ditolak/);
    await tunggu();
    assert.equal(konteksBasi(queryClient), true);
    assert.equal(h.tombol('Coba lagi'), null);
    assert.equal(h.permintaan.length, 1, 'daftar yang ditolak tidak diulang');
  });

  it('unduhan ditolak: persona disegarkan', async () => {
    pasangDokumenTiruan();
    const queryClient = klien();
    const h = pasang(m, (url) => (url.endsWith('/jurnal')
      ? galatHttp(403, new Blob([JSON.stringify({ msg: 'Akses ditolak' })], { type: 'application/json' }))
      : { data: daftar({ data: [OFFERING_MTK] }) }), { queryClient });
    await tunggu();
    h.teks();
    assert.equal(konteksBasi(queryClient), false);
    h.tombolUnduh()[0].props.onClick();
    await tunggu();
    assert.match(h.teks(), /Akses ditolak/);
    assert.equal(konteksBasi(queryClient), true);
  });

  it('unduhan ditolak yang jawabannya sudah basi tidak menyentuh persona sesi sekarang', async () => {
    pasangDokumenTiruan();
    const peristiwa = {
      'ganti akun': () => m.sesi.penyimpanKunciHasilTidakPasti.bersihkan(),
      'pindah halaman': (h) => h.bongkar(),
      'ganti tahun': (h) => h.pilihanTahun().props.onChange({ target: { value: TA_LALU } }),
    };
    for (const [nama, picu] of Object.entries(peristiwa)) {
      const queryClient = klien();
      const jawaban = tertunda();
      const h = pasang(m, (url) => (url.endsWith('/rekap') ? { data: daftar() } : jawaban.janji), { queryClient });
      await tunggu();
      h.tombolUnduh()[0].props.onClick();
      await tunggu();
      assert.equal(h.permintaan.length, 2, nama);
      picu(h);
      jawaban.gagal(galatHttp(403, new Blob([JSON.stringify({ msg: 'Akses ditolak' })])));
      await tunggu();
      assert.equal(konteksBasi(queryClient), false, nama);
    }
  });

  it('galat server atau jaringan tidak menyentuh persona', async () => {
    for (const galat of [galatHttp(500, { message: 'Terjadi kesalahan' }), new Error('jaringan putus')]) {
      const queryClient = klien();
      const h = pasang(m, () => galat, { queryClient });
      await tunggu();
      h.teks();
      await tunggu();
      assert.ok(h.tombol('Coba lagi'));
      assert.equal(konteksBasi(queryClient), false);
    }
  });
});
