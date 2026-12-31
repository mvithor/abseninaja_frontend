// Sambungan ke rute web bagian 71: alamat, badan, jumlah permintaan tetap, dan jalan sesudah penolakan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buatApiIsi } from './apiIsi.js';
import { kirimBaru, muatBlok, simpanUbah } from './kirimAbsensi.js';
import { petaStatus } from './aturanAbsensi.js';

const PETA = petaStatus([
  { id: 1, nama_status: 'Hadir', is_global: true }, { id: 2, nama_status: 'Izin', is_global: true },
  { id: 3, nama_status: 'Sakit', is_global: true }, { id: 9, nama_status: 'Tanpa Keterangan', is_global: true },
]);

/** Klien tiruan: mencatat permintaan; `jawab(metode, url, badan|params)` mengembalikan data atau melempar. */
const klien = (jawab) => {
  const minta = [];
  const satu = (metode) => async (url, ...sisa) => {
    const isi = metode === 'get' ? sisa[0]?.params : sisa[0];
    minta.push({ metode, url, isi });
    return { data: jawab(metode, url, isi) };
  };
  return { minta, get: satu('get'), post: satu('post'), put: satu('put') };
};
const galat = (status, data) => Object.assign(new Error('x'), { response: { status, data } });
const barisJam = (n, status) => ({
  data: Array.from({ length: n }, (_, i) => ({ siswa_id: `s${i}`, nama: `Murid ${i}`, absensi_mapel_id: `${status}-${i}`, status_kehadiran_id: status })),
});

describe('rute web isi absensi', () => {
  it('semua alamat di bawah /api/v1/guru dan tanpa header tambahan', async () => {
    const k = klien(() => ({ data: [] }));
    const api = buatApiIsi(k);
    await api.status();
    await api.roster('j', '2026-12-16');
    await api.idList('j', '2026-12-16');
    await api.submit({});
    await api.update([]);
    await api.pilihan({ jurnal_id: 'u' });
    await api.jurnal('u');
    await api.kirimJurnal({});
    await api.ubahJurnal('u', {});
    assert.deepEqual(k.minta.map((m) => `${m.metode} ${m.url.replace('/api/v1/guru/', '')}`), [
      'get absensi-mapel/status-kehadiran', 'get absensi-mapel/roster', 'get absensi-mapel/id-list',
      'post absensi-mapel/submit', 'put absensi-mapel/update', 'get jurnal-harian/pilihan', 'get jurnal-harian/u',
      'post jurnal-harian/submit', 'put jurnal-harian/u',
    ]);
  });
});

describe('kirim absensi pertama', () => {
  const entri = [{ siswa_id: 'a', status_kehadiran_id: 1 }, { siswa_id: 'b', status_kehadiran_id: 9 }];
  const dasar = { jadwalId: 'j1', tanggal: '2026-12-16', entri, jamIds: ['j1', 'j2'] };

  it('satu POST untuk satu blok, berapa pun muridnya', async () => {
    const k = klien(() => ({ applied_to: ['j1', 'j2'] }));
    const hasil = await kirimBaru({ api: buatApiIsi(k), ...dasar });
    assert.equal(k.minta.length, 1);
    assert.deepEqual(k.minta[0].isi, { jadwal_pelajaran_id: 'j1', tanggal: '2026-12-16', apply_block: true, entries: entri });
    assert.deepEqual(hasil.jam, ['j1', 'j2']);
  });

  it('dengan pengecualian: per jam tanpa murid yang berkonflik pada jam itu', async () => {
    const k = klien((_m, _u, isi) => ({ applied_to: [isi.jadwal_pelajaran_id] }));
    await kirimBaru({ api: buatApiIsi(k), ...dasar, kecuali: { j1: ['a'], j2: ['a', 'b'] } });
    assert.deepEqual(k.minta.map((m) => [m.isi.jadwal_pelajaran_id, m.isi.apply_block, m.isi.entries.map((e) => e.siswa_id)]), [
      ['j1', false, ['b']],
    ]);
  });

  it('per jam: jam bukan KBM dilewati; penolakan lain diteruskan beserta jam yang sudah tersimpan', async () => {
    const k = klien((_m, _u, isi) => {
      if (isi.jadwal_pelajaran_id === 'j1') return { applied_to: ['j1'] };
      throw galat(429, { kode: 'TERLALU_BANYAK_PERMINTAAN' });
    });
    await assert.rejects(
      kirimBaru({ api: buatApiIsi(k), ...dasar, kecuali: { j9: ['a'] } }),
      (e) => e.response.status === 429 && e.tersimpan.join() === 'j1',
    );
  });
});

describe('ubah absensi', () => {
  const api = (k) => buatApiIsi(k);

  it('muat blok: satu id-list per jam, jumlahnya tidak naik mengikuti murid', async () => {
    for (const n of [2, 40]) {
      const k = klien(() => barisJam(n, 1));
      const murid = await muatBlok({ api: api(k), jamIds: ['j1', 'j2'], tanggal: '2026-12-16' });
      assert.equal(k.minta.length, 2);
      assert.equal(murid.length, n);
    }
  });

  it('nilai sama antar jam: satu PUT, hanya yang disentuh, dengan nilai sebelumnya', async () => {
    const jamKe = (n) => ({ data: barisJam(2, 1).data.map((r, i) => ({ ...r, absensi_mapel_id: `${n}-${i}` })) });
    const k = klien((m, _u, isi) => (m === 'get' ? jamKe(isi.jadwal_pelajaran_id === 'j1' ? 1 : 2) : { summary: { updated: 2, locked: 0 } }));
    const lama = await muatBlok({ api: api(k), jamIds: ['j1', 'j2'], tanggal: 't' });
    k.minta.length = 0;
    const hasil = await simpanUbah({ api: api(k), jamIds: ['j1', 'j2'], tanggal: 't', murid: lama, draf: { s0: { label: 'S' } }, peta: PETA });
    assert.equal(hasil.jenis, 'tersimpan');
    const put = k.minta.filter((m) => m.metode === 'put');
    assert.equal(put.length, 1);
    assert.deepEqual(put[0].isi, {
      entries: [{ absensi_mapel_id: '1-0', status_kehadiran_id: 3 }, { absensi_mapel_id: '2-0', status_kehadiran_id: 3 }],
      sebelumnya: [{ siswa_id: 's0', status_kehadiran_id: 1 }],
    });
  });

  it('nilai berbeda antar jam: PUT per jam; jumlahnya mengikuti jam, bukan murid', async () => {
    for (const n of [2, 40]) {
      const k = klien((m, _u, isi) => (m === 'get' ? barisJam(n, isi.jadwal_pelajaran_id === 'j1' ? 1 : 2) : { summary: {} }));
      const lama = await muatBlok({ api: api(k), jamIds: ['j1', 'j2'], tanggal: 't' });
      k.minta.length = 0;
      const draf = Object.fromEntries(lama.map((x) => [x.id, { label: 'S' }]));
      await simpanUbah({ api: api(k), jamIds: ['j1', 'j2'], tanggal: 't', murid: lama, draf, peta: PETA });
      assert.deepEqual(k.minta.map((m) => m.metode), ['get', 'get', 'put', 'put']);
    }
  });

  it('tanpa perubahan tidak mengirim apa pun', async () => {
    const k = klien(() => barisJam(1, 1));
    const lama = await muatBlok({ api: api(k), jamIds: ['j1'], tanggal: 't' });
    k.minta.length = 0;
    const hasil = await simpanUbah({ api: api(k), jamIds: ['j1'], tanggal: 't', murid: lama, draf: {}, peta: PETA });
    assert.equal(hasil.jenis, 'kosong');
    assert.equal(k.minta.filter((m) => m.metode === 'put').length, 0);
  });

  it('selalu dibaca ulang: baris yang berubah di tempat lain tidak ditimpa', async () => {
    let status = 1;
    const k = klien(() => barisJam(1, status));
    const lama = await muatBlok({ api: api(k), jamIds: ['j1'], tanggal: 't' });
    status = 2;
    k.minta.length = 0;
    const hasil = await simpanUbah({ api: api(k), jamIds: ['j1'], tanggal: 't', murid: lama, draf: { s0: { label: 'S' } }, peta: PETA });
    assert.equal(hasil.jenis, 'selisih');
    assert.deepEqual(hasil.selisih.map((x) => x.id), ['s0']);
    assert.equal(k.minta.filter((m) => m.metode === 'put').length, 0);
  });
});
