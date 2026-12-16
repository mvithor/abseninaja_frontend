import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  hitungPerangkat, hitungPenyaring, pecahan, perluDitindaklanjuti, tenggatTerdekat,
} from './hitunganPerangkat.js';

const SEKARANG = new Date('2026-12-16T03:00:00Z');
const dok = (kode, lebih = {}) => ({
  id: `${kode}-${Math.random()}`, jenis: { kode, label: kode.toUpperCase() }, status: 'belum_unggah', terkunci: false,
  kunci_dibuka: null, draf: null, deadline: null, ...lebih,
});
const DATA = [
  { id: 1, mapel: { nama: 'Informatika' }, kelas: { nama: 'X RPL 1' }, dokumen: [
    dok('silabus', { status: 'disetujui' }),
    dok('cp', { status: 'menunggu_validasi' }),
    dok('tp', { status: 'perlu_revisi', deadline: '2026-12-20T16:59:00Z' }),
    dok('atp', { terkunci: true, deadline: '2026-12-01T16:59:00Z' }),
  ] },
  { id: 2, mapel: { nama: 'Matematika' }, kelas: { nama: 'X RPL 2' }, dokumen: [
    dok('silabus', { status: 'disetujui' }),
    dok('cp', { kunci_dibuka: { sampai: '2026-12-18T05:00:00Z' }, deadline: '2026-12-02T16:59:00Z' }),
    dok('tp', { deadline: '2026-12-25T16:59:00Z' }),
    dok('atp', { draf: { versi: 1 }, deadline: '2026-12-22T16:59:00Z' }),
  ] },
];

describe('pecahan', () => {
  it('satu bentuk: pembilang/penyebut', () => {
    assert.equal(pecahan(3, 8), '3/8');
    assert.equal(pecahan(0, 0), '0/0');
  });
});

describe('hitungPerangkat: satu sumber hitungan', () => {
  const h = hitungPerangkat(DATA, SEKARANG);

  it('jumlah per status, terkunci ikut Belum Unggah seperti Waka', () => {
    assert.equal(h.jumlah.total, 8);
    assert.equal(h.jumlah.disetujui, 2);
    assert.equal(h.jumlah.menunggu_validasi, 1);
    assert.equal(h.jumlah.perlu_revisi, 1);
    assert.equal(h.jumlah.belum_unggah, 4);
    assert.equal(h.jumlah.terkunci, 1);
    assert.equal(h.jumlah.kunci_dibuka, 1);
    assert.equal(h.jumlah.draf, 1);
  });

  it('terunggah = total dikurangi belum unggah, pecahan dan persen', () => {
    assert.equal(h.terunggah, 4);
    assert.equal(h.pecahanTerunggah, '4/8');
    assert.equal(h.persenDisetujui, 25);
  });

  it('daftar kosong tidak membagi dengan nol', () => {
    const kosong = hitungPerangkat([], SEKARANG);
    assert.equal(kosong.jumlah.total, 0);
    assert.equal(kosong.persenDisetujui, 0);
    assert.equal(kosong.pecahanTerunggah, '0/0');
  });

  it('perluDitindaklanjuti: revisi dulu, lalu kunci dibuka, lalu belum unggah menurut tenggat; terkunci tidak masuk', () => {
    const daftar = perluDitindaklanjuti(DATA, SEKARANG);
    assert.deepEqual(daftar.map((x) => x.dokumen.jenis.kode), ['tp', 'cp', 'atp', 'tp']);
    assert.deepEqual(daftar.map((x) => x.penugasan.id), [1, 2, 2, 2]);
    assert.equal(h.perluDitindaklanjuti.length, 4);
  });

  it('tenggatTerdekat: hanya dokumen yang bisa diunggah dengan tenggat belum lewat', () => {
    const t = tenggatTerdekat(DATA, SEKARANG);
    assert.equal(t.dokumen.jenis.kode, 'tp');
    assert.equal(t.dokumen.deadline, '2026-12-20T16:59:00Z');
    assert.equal(tenggatTerdekat([], SEKARANG), null);
  });
});

describe('hitungPenyaring: angka pada segmen status halaman Perangkat Ajar', () => {
  it('Belum diunggah tidak memuat yang terkunci; Terkunci terpisah', () => {
    const c = hitungPenyaring(DATA, SEKARANG);
    assert.deepEqual(c, {
      semua: 8, belum_unggah: 3, terkunci: 1, perlu_revisi: 1, menunggu_validasi: 1, disetujui: 2,
    });
  });
});
