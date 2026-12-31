// GET /bantuan (K3-C): satu jalur, kunci kueri memuat pengguna, bentuk dijaga, 403 dan 429 mengikuti jalur yang sama dengan rute dasbor lain.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DASAR, JALUR, PESAN_BENTUK_ASING, ambilBantuan, kunciBantuan, kunciKepsek,
} from './apiKepalaSekolah.js';

const klienTiruan = (jawab) => {
  const panggilan = [];
  return { panggilan, get: async (jalur, opsi) => { panggilan.push({ jalur, opsi }); return jawab(); } };
};

describe('ambilBantuan', () => {
  it('memanggil satu GET /bantuan tanpa parameter dan mengembalikan data dan meta', async () => {
    const klien = klienTiruan(() => ({ data: { data: { kelompok: [] }, meta: { versi: 'v1' } } }));
    const hasil = await ambilBantuan(klien);
    assert.equal(JALUR.bantuan, `${DASAR}/bantuan`);
    assert.equal(klien.panggilan.length, 1);
    assert.equal(klien.panggilan[0].jalur, JALUR.bantuan);
    assert.equal(klien.panggilan[0].opsi, undefined);
    assert.deepEqual(hasil, { data: { kelompok: [] }, meta: { versi: 'v1' } });
  });

  it('bentuk asing (larik atau teks) ditolak dengan pesan bentuk asing', async () => {
    await assert.rejects(ambilBantuan(klienTiruan(() => ({ data: { data: [], meta: {} } }))), (e) => e.pesanPengguna === PESAN_BENTUK_ASING);
    await assert.rejects(ambilBantuan(klienTiruan(() => ({ data: { data: 'x', meta: {} } }))), (e) => e.pesanPengguna === PESAN_BENTUK_ASING);
  });

  it('403 menjadi galat tanpa akses', async () => {
    const klien = klienTiruan(() => { throw Object.assign(new Error('403'), { response: { status: 403, data: {} } }); });
    await assert.rejects(ambilBantuan(klien), (e) => e.info?.tanpaAkses === true);
  });
});

describe('kunciBantuan', () => {
  it('memuat id pengguna dan berada di keluarga kunci kepala sekolah', () => {
    assert.deepEqual(kunciBantuan(7), ['kepala-sekolah', 7, 'bantuan']);
    assert.deepEqual(kunciBantuan(7).slice(0, 2), kunciKepsek(7));
    assert.notDeepEqual(kunciBantuan(7), kunciBantuan(8));
  });
});
