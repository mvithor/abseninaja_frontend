import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { susunKepatuhan } from '../../../../apps/kepala-sekolah/aturanKinerjaGuru.js';
import { angkaStrip, csvPeringkat, ringkasHari } from './aturanStrip.js';

describe('kepatuhan satu hari', () => {
  it('belum lengkap dulu, isian terisi dari yang wajib; tanpa angka bukan "belum lengkap"', () => {
    const h = ringkasHari([
      { nama: 'Ani', slot: 2, absensi: 2, jurnal: 2 }, { nama: 'Budi', slot: 3, absensi: 1, jurnal: 3 }, { nama: 'Cici', slot: null, absensi: null, jurnal: null },
    ]);
    assert.deepEqual(h.baris.map((b) => [b.nama, b.lengkap]), [['Budi', false], ['Ani', true], ['Cici', null]]);
    // "Sudah diisi" = absensi saja: 3 dari 5 slot. Jurnal tidak ikut persen.
    assert.deepEqual([h.terisi, h.wajib, h.persen, h.belumLengkap, h.baris[0].persenAbsensi], [3, 5, 60, 1, 33]);
  });

  it('absensi penuh tetapi jurnal belum: tetap lengkap, jurnal ditandai terpisah', () => {
    const h = ringkasHari([{ nama: 'Ani', slot: 2, absensi: 2, jurnal: 0 }]);
    assert.equal(h.baris[0].lengkap, true);
    assert.equal(h.baris[0].jurnalBelum, true);
    assert.equal(h.persen, 100);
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

describe('kepatuhan hari ini pada strip', () => {
  it('angka sementara dari hari_berjalan (absensi saja) ditandai sementara', () => {
    const hb = {
      tanggal: '2026-12-15', status: 'sementara', data: [
        { guru: { id: 1, nama: 'Ani' }, slot_wajib: 4, slot_terisi: 3, jurnal_terisi: 0 },
        { guru: { id: 2, nama: 'Budi' }, slot_wajib: 4, slot_terisi: 4, jurnal_terisi: 4 },
      ],
    };
    const a = angkaStrip({ kepatuhan: susunKepatuhan({ data: [], meta: { status: 'belum_dicatat', tanggal: '2026-12-15' }, hari_berjalan: hb }) });
    assert.equal(a.kepatuhan, 87.5);
    assert.equal(a.kepatuhanSementara, true);
  });

  it('hari libur: Libur; tanpa angka: null', () => {
    const libur = susunKepatuhan({ data: [], meta: { status: 'libur', tanggal: '2026-12-15' }, hari_berjalan: { tanggal: '2026-12-15', status: 'libur', data: [] } });
    assert.equal(angkaStrip({ kepatuhan: libur }).kepatuhanLibur, true);
    assert.equal(angkaStrip({ kepatuhan: libur }).kepatuhan, null);
  });
});

describe('unduhan peringkat', () => {
  it('menyebut cakupannya, desimal memakai teks yang tampil', () => {
    const csv = csvPeringkat({
      labelKomponen: 'Keterisian', halaman: 2, jumlahHalaman: 3, totalGuru: 120, periode: { dari: '2026-12-01', sampai: '2026-12-14' },
      baris: [{ peringkat: 51, nama: 'A', statusLabel: 'Terperingkat', gabungan: { nilai: 87, teks: '87,0' }, komponen: [] }],
    }, 'terendah');
    assert.match(csv, /"Periode","2026-12-01 sampai 2026-12-14"/);
    assert.match(csv, /"Peringkat menurut","Keterisian, terendah"/);
    assert.match(csv, /"Halaman","2 dari 3 \(1 dari 120 guru\)"/);
    assert.match(csv, /"51","A","Terperingkat","87,0"/);
  });
});
