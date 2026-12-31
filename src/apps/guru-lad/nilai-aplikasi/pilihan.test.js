import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARA, PILIHAN, butirTautan, isianDariTautan,
} from './pilihan.js';

const dasar = { asal: 'TUGAS_MAPEL', asalRef: 'u-1' };
const butir = (isi) => butirTautan({ ...dasar, ...isi });
const badan = (tambahan) => ({ asal: 'TUGAS_MAPEL', asal_ref: 'u-1', ...tambahan });

describe('Terjemahan pilihan guru ke peran dan TP (kontrak bagian 8)', () => {
  it('latihan dan PAS tanpa TP; nanti saja tidak mengirim apa pun', () => {
    assert.deepEqual(butir({ pilihan: PILIHAN.LATIHAN, tpId: [1] }).butir, badan({ peran: 'FORMATIF' }));
    assert.deepEqual(butir({ pilihan: PILIHAN.SAS }).butir, badan({ peran: 'SAS' }));
    assert.deepEqual(butir({ pilihan: PILIHAN.NANTI }), { butir: null, galat: null });
  });

  it('satu TP menjadi SUMATIF_TP; tanpa TP ditolak', () => {
    assert.deepEqual(butir({ pilihan: PILIHAN.SATU, tpId: [7] }).butir, badan({ peran: 'SUMATIF_TP', tp: [{ tp_id: 7 }] }));
    assert.ok(butir({ pilihan: PILIHAN.SATU }).galat);
    assert.ok(butir({ pilihan: PILIHAN.SATU, tpId: [null] }).galat);
    assert.ok(butir({ pilihan: PILIHAN.SATU, tpId: [''] }).galat);
  });

  it('dua TP atau lebih: isi sendiri (bawaan) atau angka gabungan 2 sampai 10 TP', () => {
    assert.deepEqual(butir({ pilihan: PILIHAN.BANYAK, tpId: [1, 2] }).butir, badan({ peran: 'TIDAK_DIHITUNG' }));
    assert.deepEqual(
      butir({ pilihan: PILIHAN.BANYAK, cara: CARA.GABUNG, tpId: [1, 2] }).butir,
      badan({ peran: 'SUMATIF_TP', tp: [{ tp_id: 1 }, { tp_id: 2 }] }),
    );
    assert.ok(butir({ pilihan: PILIHAN.BANYAK, cara: CARA.GABUNG, tpId: [1] }).galat);
    assert.ok(butir({ pilihan: PILIHAN.BANYAK, cara: CARA.GABUNG, tpId: [...Array(11).keys()] }).galat);
  });

  it('belum memilih: tidak ada peran yang dipilihkan', () => {
    assert.ok(butir({ pilihan: '' }).galat);
    assert.equal(isianDariTautan(null).pilihan, '');
  });

  it('proyek pada latihan dan bobot TP yang tetap dipilih tidak hilang', () => {
    assert.deepEqual(
      butir({ pilihan: PILIHAN.LATIHAN, lama: { peran: 'FORMATIF', proyek_id: 4, tp: [] } }).butir,
      badan({ peran: 'FORMATIF', proyek_id: 4 }),
    );
    const lama = { peran: 'SUMATIF_TP', tp: [{ tp_id: 1, bobot: 2 }, { tp_id: 2, bobot: null }] };
    assert.deepEqual(butir({ pilihan: PILIHAN.BANYAK, cara: CARA.GABUNG, tpId: [1, 3], lama }).butir.tp, [{ tp_id: 1, bobot: 2 }, { tp_id: 3 }]);
  });

  it('isian dialog dari tautan yang sudah ada', () => {
    const tp = (...ids) => ids.map((tp_id) => ({ tp_id, bobot: null }));
    assert.equal(isianDariTautan({ peran: 'SUMATIF_TP', tp: tp(1) }).pilihan, PILIHAN.SATU);
    assert.deepEqual(isianDariTautan({ peran: 'SUMATIF_TP', tp: tp(1, 2) }), { pilihan: PILIHAN.BANYAK, tpId: [1, 2], cara: CARA.GABUNG });
    assert.equal(isianDariTautan({ peran: 'TIDAK_DIHITUNG', tp: [] }).cara, CARA.SENDIRI);
    assert.equal(isianDariTautan({ peran: 'FORMATIF', tp: [] }).pilihan, PILIHAN.LATIHAN);
    assert.equal(isianDariTautan({ peran: 'SAS', tp: [] }).pilihan, PILIHAN.SAS);
  });
});
