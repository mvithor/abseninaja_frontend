// Batas ketuntasan yang berlaku (kontrak KKTP-SATU). Semua angka karangan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { asalBatas, batasBerlaku } from './batasKktp.js';
import { kolomDari, ringkasMurid } from '../nilai/aturanMatriks.js';
import { buatApiPenilaian } from '../penilaian-bersama/apiPenilaian.js';
import { basi } from '../penilaian-bersama/segarBaca.js';

const TP = [{ kode: '1.2', kktp: 66 }, { kode: '1.1', kktp: 75 }];

describe('batas yang berlaku', () => {
  it('server lama (bidang tidak ada) memakai kkm; null berarti tidak ada batas', () => {
    assert.equal(batasBerlaku({ kkm: 70 }), 70);
    assert.equal(batasBerlaku({}), null);
    assert.equal(batasBerlaku({ kkm: 70, kkm_berlaku: 75 }), 75);
    assert.equal(batasBerlaku({ kkm: 70, kkm_berlaku: null }), null);
    assert.equal(batasBerlaku({ kkm: 70, kkm_berlaku: 0 }), 0);
  });

  it('keterangan hanya bila berasal dari TP dan berbeda dari isian guru; TP ber-KKTP tertinggi yang disebut', () => {
    assert.equal(asalBatas({ kkm: 70, kkm_berlaku: 75, kkm_sumber: 'TP', kktp_tp: TP }), 'Batas 75 dari KKTP TP 1.1');
    // Skala tampil: nilai maksimal 50, KKTP TP tetap 0 sampai 100.
    assert.equal(asalBatas({ kkm: null, kkm_berlaku: 38, kkm_sumber: 'TP', kktp_tp: [{ kode: null, kktp: 75 }] }), 'Batas 38 dari KKTP TP');
    assert.equal(asalBatas({ kkm: 75, kkm_berlaku: 75, kkm_sumber: 'TP', kktp_tp: TP }), '');
    assert.equal(asalBatas({ kkm: 70, kkm_berlaku: 70, kkm_sumber: 'PENILAIAN', kktp_tp: [] }), '');
    assert.equal(asalBatas({ kkm: 70, kkm_berlaku: null, kkm_sumber: null }), '');
    assert.equal(asalBatas({ kkm: 70 }), '');
  });

  it('menu Nilai: tanda dan hitungan di bawah batas mengikuti kkm_berlaku', () => {
    const sesi = [
      { id: 'a', kkm: 70, kkm_berlaku: 75, kkm_sumber: 'TP', kktp_tp: TP },
      { id: 'b', kkm: 90, kkm_berlaku: null, kkm_sumber: null, kktp_tp: [] },
      { id: 'c', kkm: 80 },
    ];
    const kolom = kolomDari({ sesi_list: sesi }, 'PRAKTIK');
    assert.deepEqual(kolom.map((k) => [k.kkm, k.asalBatas]), [[75, 'Batas 75 dari KKTP TP 1.1'], [null, undefined], [80, undefined]]);
    const r = ringkasMurid(kolom, () => ({ teks: '72', terkunci: false }), { hariIni: '2026-12-25', zona: 'Asia/Jakarta', semesterTerkunci: false });
    assert.equal(r.bawah, 2);
  });
});

describe('sesudah menautkan TP', () => {
  it('bacaan tugas dan sesi dibuat basi, dan jawaban server diteruskan utuh', async () => {
    const api = buatApiPenilaian({ put: async () => ({ data: { msg: 'ok' } }) });
    const sebelum = Date.now() - 1;
    assert.deepEqual(await api.tautkanTp('k-1', {}), { msg: 'ok' });
    assert.deepEqual([basi('tugas', sebelum), basi('sesi', sebelum)], [true, true]);
  });
});
