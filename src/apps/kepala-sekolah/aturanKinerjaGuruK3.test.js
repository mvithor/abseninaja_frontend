// Kinerja Guru K3: batas rentang 200 hari, mapel di bawah nama guru, dan kepatuhan hari berjalan (`hari_berjalan`).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HARI_RENTANG_KINERJA_MAKS, PESAN_RENTANG, pesanRentangKinerja, rentangBawaan, susunKepatuhan, susunPeringkat, susunTugasPenilaian, teksMapel,
} from './aturanKinerjaGuru.js';

describe('rentang 200 hari', () => {
  it('batas 200 hari inklusif; 201 hari ditolak dengan pesan 200 hari', () => {
    assert.equal(HARI_RENTANG_KINERJA_MAKS, 200);
    assert.equal(pesanRentangKinerja({ dari: '2026-06-01', sampai: '2026-12-17' }), null); // 200 hari
    assert.equal(pesanRentangKinerja({ dari: '2026-06-01', sampai: '2026-12-18' }), PESAN_RENTANG.terlaluPanjang);
    assert.match(PESAN_RENTANG.terlaluPanjang, /200 hari/);
  });

  it('rentang bawaan = bulan berjalan sampai kemarin', () => {
    assert.deepEqual(rentangBawaan('2026-12-15'), { dari: '2026-12-01', sampai: '2026-12-14' });
  });
});

describe('mapel di bawah nama guru', () => {
  it('digabung koma; kosong atau bukan larik berarti tidak ada baris kedua (null), bukan "-"', () => {
    assert.equal(teksMapel(['Matematika', 'Fisika']), 'Matematika, Fisika');
    assert.equal(teksMapel(['Matematika']), 'Matematika');
    assert.equal(teksMapel([]), null);
    assert.equal(teksMapel(undefined), null);
    assert.equal(teksMapel('Matematika'), null);
    assert.equal(teksMapel(['  ', null, 'PJOK']), 'PJOK');
  });

  it('peringkat: mapel pada baris guru', () => {
    const r = susunPeringkat({ data: [{ status: 'terperingkat', guru: { id: 1, nama: 'Ani' }, mapel: ['IPA', 'IPS'] }, { status: 'terperingkat', guru: { id: 2, nama: 'Budi' }, mapel: [] }], meta: {} });
    assert.deepEqual(r.baris.map((b) => b.mapel), ['IPA, IPS', null]);
  });

  it('tugas dan penilaian: mapel pada per_guru', () => {
    const r = susunTugasPenilaian({
      data: { tugas: { pembilang: 1, penyebut: 2, persen: 50 }, penilaian: null, per_guru: [{ guru: { id: 1, nama: 'Ani' }, mapel: ['IPA'], tugas: { pembilang: 1, penyebut: 2, persen: 50 }, penilaian: null }] },
      meta: {},
    });
    assert.equal(r.baris[0].mapel, 'IPA');
  });

  it('kepatuhan: mapel pada baris guru', () => {
    const r = susunKepatuhan({
      data: [{ guru: { id: 1, nama: 'Ani' }, mapel: ['IPA'], slot: 2, absensi_terisi: 2, jurnal_terisi: 1, final: true }],
      meta: { status: 'ok', tanggal: '2026-12-14', final: true },
    });
    assert.equal(r.baris[0].mapel, 'IPA');
  });
});

const hb = (ubah = {}) => ({
  tanggal: '2026-12-15', status: 'sementara', zona: 'Asia/Jakarta', final_pada: '2026-12-15T12:00:00.000Z', jam_final: '19:00',
  data: [
    { guru: { id: 1, nama: 'Ani' }, mapel: ['IPA'], tanggal: '2026-12-15', status: 'sementara', slot_wajib: 4, slot_terisi: 3, jurnal_terisi: 1, persen: 75, final_pada: null, jam_final: '19:00' },
    { guru: { id: 2, nama: 'Budi' }, mapel: [], tanggal: '2026-12-15', status: 'sementara', slot_wajib: 2, slot_terisi: 2, jurnal_terisi: 2, persen: 100, final_pada: null, jam_final: '19:00' },
  ],
  ...ubah,
});
const metaBelumDicatat = { status: 'belum_dicatat', tanggal: '2026-12-15', hari: { sifat: 'HARI_BELAJAR' } };

describe('hari berjalan pada kepatuhan', () => {
  it('hari ini belum dicatat tetapi ada angka sementara: baris dari hari_berjalan, ditandai Belum final', () => {
    const r = susunKepatuhan({ data: [], meta: metaBelumDicatat, hari_berjalan: hb() });
    assert.equal(r.keadaan, 'ok');
    assert.equal(r.sementara, true);
    assert.equal(r.adaBelumFinal, true);
    assert.deepEqual(r.baris.map((b) => [b.nama, b.slot, b.absensi, b.jurnal, b.penanda, b.mapel]), [
      ['Ani', 4, 3, 1, 'Belum final', 'IPA'],
      ['Budi', 2, 2, 2, 'Belum final', null],
    ]);
    assert.equal(r.baris[0].teksAbsensi, '3/4');
    assert.equal(r.jamFinal, '19:00');
  });

  it('hari ini final: penanda Final dan bukan sementara', () => {
    const r = susunKepatuhan({ data: [], meta: { ...metaBelumDicatat, status: 'ok', final: true }, hari_berjalan: hb({ status: 'final', data: hb().data.map((b) => ({ ...b, status: 'final' })) }) });
    assert.equal(r.sementara, false);
    assert.equal(r.adaBelumFinal, false);
    assert.equal(r.baris[0].penanda, 'Final');
  });

  it('hari_berjalan libur atau belum_diatur memakai keadaan kosong yang sudah ada', () => {
    assert.equal(susunKepatuhan({ data: [], meta: { status: 'libur', tanggal: '2026-12-15' }, hari_berjalan: hb({ status: 'libur', data: [] }) }).keadaan, 'libur');
    const belum = susunKepatuhan({ data: [], meta: { status: 'belum_diatur', tanggal: '2026-12-15' }, hari_berjalan: hb({ status: 'belum_diatur', data: [] }) });
    assert.equal(belum.keadaan, 'belum_diatur');
    assert.deepEqual(belum.baris, []);
  });

  it('hari_berjalan sementara tanpa baris: keadaan ok kosong', () => {
    const r = susunKepatuhan({ data: [], meta: metaBelumDicatat, hari_berjalan: hb({ data: [] }) });
    assert.equal(r.keadaan, 'ok');
    assert.deepEqual(r.baris, []);
  });

  it('tanggal yang diminta bukan hari ini: hari_berjalan diabaikan, data biasa dipakai', () => {
    const r = susunKepatuhan({
      data: [{ guru: { id: 9, nama: 'Cici' }, slot: 2, absensi_terisi: 2, jurnal_terisi: 2, final: true }],
      meta: { status: 'ok', tanggal: '2026-12-10', final: true },
      hari_berjalan: hb(),
    });
    assert.deepEqual(r.baris.map((b) => b.nama), ['Cici']);
    assert.equal(r.sementara, false);
  });

  it('tanpa hari_berjalan (server lama): perilaku lama', () => {
    const r = susunKepatuhan({ data: [], meta: metaBelumDicatat });
    assert.equal(r.keadaan, 'belum_dicatat');
    assert.equal(r.sementara, false);
  });
});
