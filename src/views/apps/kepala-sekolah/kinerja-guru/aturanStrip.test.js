import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { angkaStrip, ringkasHari } from './aturanStrip.js';

describe('kepatuhan satu hari', () => {
  it('belum lengkap dulu, isian terisi dari yang wajib; tanpa angka bukan "belum lengkap"', () => {
    const h = ringkasHari([
      { nama: 'Ani', slot: 2, absensi: 2, jurnal: 2 }, { nama: 'Budi', slot: 3, absensi: 1, jurnal: 3 }, { nama: 'Cici', slot: null, absensi: null, jurnal: null },
    ]);
    assert.deepEqual(h.baris.map((b) => [b.nama, b.lengkap]), [['Budi', false], ['Ani', true], ['Cici', null]]);
    assert.deepEqual([h.terisi, h.wajib, h.persen, h.belumLengkap, h.baris[0].persenAbsensi], [8, 10, 80, 1, 33]);
    assert.equal(ringkasHari([]).persen, null);
  });
});

describe('angka strip', () => {
  const guru = (status, nilai) => ({ status, komponen: [{ kunci: 'keterisian', berlaku: true, nilai }] });
  it('keterisian hanya dari guru terperingkat; perangkat memakai kelengkapan dari server', () => {
    const a = angkaStrip({
      peringkat: { keadaan: 'ada', totalGuru: 3, jumlahTerperingkat: 2, baris: [guru('terperingkat', 90), guru('terperingkat', 70), guru('dikecualikan', 10)] },
      perangkat: { kelengkapan: 76.4, ringkasan: [{ kunci: 'total', nilai: 10 }, { kunci: 'belum_unggah', nilai: 5 }] },
    });
    assert.deepEqual([a.keterisian, a.perangkat], [80, 76.4]);
    assert.equal(angkaStrip({ perangkat: { ringkasan: [] } }).perangkat, null);
  });
});
