import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { hitungPerangkat } from '../../../components/perangkat-ajar/hitunganPerangkat.js';
import {
  daftarTindak, hitungKelompok, kelompokDokumen, kartuTenggat, relatifHari, ringkasPerJenis, tanggalPanjang, tanggalSingkat, tanggalTerpendek,
} from './ringkasDasbor.js';

const SEKARANG = new Date('2026-12-16T03:00:00Z');
const dok = (kode, lebih = {}) => ({
  id: `${kode}-${Math.random()}`, jenis: { kode, label: kode.toUpperCase() }, status: 'belum_unggah', terkunci: false,
  kunci_dibuka: null, draf: null, deadline: null, ...lebih,
});
const DATA = [
  { id: 1, mapel: { nama: 'Informatika' }, kelas: { nama: 'X RPL 1' }, dokumen: [
    dok('silabus', { status: 'disetujui', deadline: '2026-12-10T16:59:00Z' }),
    dok('cp', { status: 'menunggu_validasi', deadline: '2026-12-20T16:59:00Z' }),
    dok('tp', { status: 'perlu_revisi', deadline: '2026-12-20T16:59:00Z', feedback_terakhir: { catatan: 'Lengkapi' } }),
    dok('atp', { terkunci: true, deadline: '2026-12-01T16:59:00Z' }),
  ] },
  { id: 2, mapel: { nama: 'Matematika' }, kelas: { nama: 'X RPL 2' }, dokumen: [
    dok('silabus', { status: 'disetujui', deadline: '2026-12-10T16:59:00Z' }),
    dok('cp', { kunci_dibuka: { sampai: '2026-12-18T05:00:00Z' }, deadline: '2026-12-02T16:59:00Z' }),
    dok('tp', { deadline: '2026-12-25T16:59:00Z' }),
    dok('atp', { draf: { versi: 1 }, deadline: '2026-12-22T16:59:00Z' }),
  ] },
];

describe('tanggal', () => {
  it('panjang, singkat, terpendek', () => {
    assert.equal(tanggalPanjang('2027-01-25'), 'Senin, 25 Januari 2027');
    assert.equal(tanggalSingkat('2027-01-25'), 'Sen, 25 Jan');
    assert.equal(tanggalTerpendek('2026-12-18'), '18 Des');
  });
});

describe('kelompok dokumen mengikuti hitungan bersama', () => {
  it('kelompok dari status server; terkunci, kunci dibuka, dan draf masuk Belum diunggah', () => {
    const k = (lebih) => kelompokDokumen(dok('x', lebih), SEKARANG);
    assert.equal(k({ status: 'disetujui' }), 'dis');
    assert.equal(k({ status: 'menunggu_validasi' }), 'men');
    assert.equal(k({ status: 'perlu_revisi' }), 'per');
    assert.equal(k({ terkunci: true }), 'bel');
    assert.equal(k({ draf: { versi: 1 } }), 'bel');
    assert.equal(k({ status: 'perlu_revisi', kunci_dibuka: { sampai: '2026-12-18T05:00:00Z' } }), 'per');
  });

  it('angka kelompok sama dengan hitungPerangkat (satu sumber)', () => {
    const c = hitungKelompok(DATA, SEKARANG);
    const h = hitungPerangkat(DATA, SEKARANG).jumlah;
    assert.equal(c.dis, h.disetujui);
    assert.equal(c.men, h.menunggu_validasi);
    assert.equal(c.per, h.perlu_revisi);
    assert.equal(c.bel, h.belum_unggah);
    assert.equal(c.tindak, c.per + c.bel);
    assert.equal(c.dis + c.men + c.per + c.bel, h.total);
  });
});

describe('daftarTindak', () => {
  it('Perlu tindakan: revisi dulu, lalu belum diunggah menurut tenggat, tenggat kosong terakhir; terkunci ikut', () => {
    const l = daftarTindak(DATA, 'tindak', SEKARANG);
    assert.equal(l.length, 5);
    assert.equal(l[0].dokumen.jenis.kode, 'tp');
    assert.equal(l[0].kelompok, 'per');
    assert.deepEqual(l.slice(1).map((b) => b.dokumen.jenis.kode), ['atp', 'cp', 'atp', 'tp']);
  });

  it('penyaring tunggal dan penyaring tak dikenal', () => {
    assert.equal(daftarTindak(DATA, 'dis', SEKARANG).length, 2);
    assert.equal(daftarTindak(DATA, 'men', SEKARANG).length, 1);
    assert.equal(daftarTindak(DATA, 'per', SEKARANG).length, 1);
    assert.equal(daftarTindak(DATA, 'bel', SEKARANG).length, 4);
    assert.equal(daftarTindak(DATA, 'ngawur', SEKARANG).length, 5);
  });

  it('tenggat kosong diurutkan paling akhir', () => {
    const l = daftarTindak([{ id: 3, dokumen: [dok('a'), dok('b', { deadline: '2026-12-30T00:00:00Z' })] }], 'bel', SEKARANG);
    assert.deepEqual(l.map((b) => b.dokumen.jenis.kode), ['b', 'a']);
  });
});

describe('ringkasPerJenis', () => {
  const r = ringkasPerJenis(DATA, SEKARANG);
  it('satu baris per jenis menurut urutan kemunculan, dengan tenggat paling awal dan segmen per dokumen', () => {
    assert.deepEqual(r.map((x) => x.kode), ['silabus', 'cp', 'tp', 'atp']);
    assert.equal(r[0].total, 2);
    assert.equal(r[0].disetujui, 2);
    assert.deepEqual(r[0].segmen, ['dis', 'dis']);
    assert.deepEqual(r[1].segmen, ['men', 'bel']);
    assert.equal(r[1].tenggat, '2026-12-02T16:59:00Z');
    assert.equal(r[3].tenggat, '2026-12-01T16:59:00Z');
  });
  it('tenggat null bila tidak satu pun dokumen punya tenggat', () => {
    assert.equal(ringkasPerJenis([{ id: 1, dokumen: [dok('cp')] }], SEKARANG)[0].tenggat, null);
  });
  it('jumlah baris dihitung dari jenis, bukan dari penugasan (tidak naik mengikuti penugasan)', () => {
    const banyak = Array.from({ length: 20 }, (_, i) => ({ id: i, dokumen: [dok('cp'), dok('tp')] }));
    assert.equal(ringkasPerJenis(banyak, SEKARANG).length, 2);
  });
});

describe('kartuTenggat', () => {
  it('jenis dengan tenggat terdekat yang belum lewat, hari lagi menurut tanggal zona sekolah, dan pecahan terunggah', () => {
    const k = kartuTenggat(DATA, 'Asia/Jakarta', SEKARANG);
    assert.equal(k.label, 'TP');
    assert.equal(k.hariLagi, 4);
    assert.equal(k.waktu, '2026-12-20T16:59:00Z');
    assert.equal(k.terunggah, 1);
    assert.equal(k.total, 2);
    assert.equal(k.persen, 50);
  });
  it('null bila tidak ada tenggat mendatang', () => {
    assert.equal(kartuTenggat([{ id: 1, dokumen: [dok('cp')] }], 'Asia/Jakarta', SEKARANG), null);
  });
  it('hari ini dihitung nol hari', () => {
    const k = kartuTenggat([{ id: 1, dokumen: [dok('cp', { deadline: '2026-12-16T16:59:00Z' })] }], 'Asia/Jakarta', SEKARANG);
    assert.equal(k.hariLagi, 0);
  });
});

describe('relatifHari', () => {
  it('lewat, hari ini, besok, dan n hari lagi', () => {
    assert.equal(relatifHari('2026-12-13', '2026-12-16'), 'lewat 3 hari');
    assert.equal(relatifHari('2026-12-16', '2026-12-16'), 'hari ini');
    assert.equal(relatifHari('2026-12-17', '2026-12-16'), 'besok');
    assert.equal(relatifHari('2026-12-27', '2026-12-16'), '11 hari lagi');
  });
});
