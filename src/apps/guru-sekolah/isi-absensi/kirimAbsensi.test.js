// Sambungan ke rute web bagian 71: alamat, badan, jumlah permintaan yang tidak naik mengikuti murid, dan urutan kirim.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buatApiIsi } from './apiIsi.js';
import { blokSama, kirimIsian, muatDaftarJam } from './kirimAbsensi.js';

/** Klien tiruan: mencatat permintaan; `jawab(metode, url, badan|params)` mengembalikan data atau melempar. */
const klien = (jawab) => {
  const minta = [];
  const satu = (metode) => async (url, ...sisa) => {
    const isi = metode === 'get' ? sisa[0]?.params : sisa[0];
    const konfig = metode === 'get' ? sisa[0] : sisa[1];
    minta.push({ metode, url, isi, konfig });
    return { data: jawab(metode, url, isi) };
  };
  return { minta, get: satu('get'), post: satu('post') };
};
const galat = (status, data) => Object.assign(new Error('x'), { response: { status, data } });

describe('rute web isi absensi', () => {
  it('semua alamat di bawah /api/v1/guru, hanya baca dan kirim baru, pemeriksaan sesi ikut dibawa', async () => {
    const k = klien(() => ({ data: [] }));
    const api = buatApiIsi(k);
    const konfig = { sesiMasihSama: () => true };
    await api.status();
    await api.roster('j', '2026-12-16', konfig);
    await api.idList('j', '2026-12-16', konfig);
    await api.submit({}, konfig);
    await api.pilihan({ jadwal_pelajaran_id: 'j' }, konfig);
    await api.jurnal('u');
    await api.kirimJurnal({}, konfig);
    assert.deepEqual(k.minta.map((m) => `${m.metode} ${m.url.replace('/api/v1/guru/', '')}`), [
      'get absensi-mapel/status-kehadiran', 'get absensi-mapel/roster', 'get absensi-mapel/id-list',
      'post absensi-mapel/submit', 'get jurnal-harian/pilihan', 'get jurnal-harian/u', 'post jurnal-harian/submit',
    ]);
    assert.deepEqual([1, 2, 3, 4, 6].map((i) => k.minta[i].konfig.sesiMasihSama), Array(5).fill(konfig.sesiMasihSama));
    assert.equal(api.update, undefined);
    assert.equal(api.ubahJurnal, undefined);
  });
});

describe('kirim isian pertama', () => {
  const dasar = { jadwalId: 'j1', jamIds: ['j1', 'j2'], isi: { tanggal: 't', entries: [] } };

  it('server dengan jadwal_ids: satu POST blok yang mengikat jam', async () => {
    const k = klien(() => ({ applied_to: ['j1', 'j2'] }));
    const hasil = await kirimIsian({ ...dasar, kirim: (b) => buatApiIsi(k).submit(b), kirimBlok: true });
    assert.equal(k.minta.length, 1);
    assert.deepEqual(k.minta[0].isi, { ...dasar.isi, jadwal_pelajaran_id: 'j1', apply_block: true, jadwal_ids: ['j1', 'j2'] });
    assert.deepEqual(hasil.tersimpan, ['j1', 'j2']);
  });

  it('server lama: satu POST per jam, tanpa jadwal_ids; jam bukan KBM dilewati', async () => {
    const k = klien((_m, _u, isi) => {
      if (isi.jadwal_pelajaran_id === 'j1') throw galat(409, { kode: 'JAM_BUKAN_KBM' });
      return {};
    });
    const hasil = await kirimIsian({ ...dasar, kirim: (b) => buatApiIsi(k).submit(b), kirimBlok: false });
    assert.deepEqual(k.minta.map((m) => [m.isi.jadwal_pelajaran_id, m.isi.apply_block, 'jadwal_ids' in m.isi]), [['j1', false, false], ['j2', false, false]]);
    assert.deepEqual(hasil.tersimpan, ['j2']);
  });

  it('server lama: galat menghentikan sisanya dan membawa jam yang sudah tersimpan', async () => {
    const k = klien((_m, _u, isi) => {
      if (isi.jadwal_pelajaran_id === 'j1') return {};
      throw galat(429, {});
    });
    await assert.rejects(
      kirimIsian({ ...dasar, jamIds: ['j1', 'j2', 'j3'], kirim: (b) => buatApiIsi(k).submit(b), kirimBlok: false }),
      (e) => e.response.status === 429 && e.tersimpan.join() === 'j1',
    );
    assert.equal(k.minta.length, 2);
  });

  it('daftar dibaca satu kali per jam, jumlahnya tidak naik mengikuti murid', async () => {
    for (const n of [2, 40]) {
      const k = klien(() => ({ data: Array.from({ length: n }, (_, i) => ({ siswa_id: `s${i}` })) }));
      const daftar = await muatDaftarJam({ api: buatApiIsi(k), jamIds: ['j1', 'j2'], tanggal: 't' });
      assert.equal(k.minta.length, 2);
      assert.equal(daftar[0].data.length, n);
    }
  });

  it('susunan jam dibandingkan sebagai himpunan', () => {
    assert.equal(blokSama(['j2', 'j1'], ['j1', 'j2']), true);
    assert.equal(blokSama(['j1', 'j2', 'j3'], ['j1', 'j2']), false);
    assert.equal(blokSama(['j1', 'j3'], ['j1', 'j2']), false);
  });
});
