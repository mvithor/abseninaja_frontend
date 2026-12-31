import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  HARI_KERJA_BAWAAN, PILIHAN_HARI, RADIUS, adalahJamBawaan, isianJam, isianJamBawaan, isianTitik, jamSama,
  peringatanAkurasi, susunBadanPengaturan, tautanPeta, teksAkurasi, teksHariKerja, validasiJam, validasiTitik,
} from './aturanJamKerja.js';

const titikSah = { lintang: '-6.2', bujur: '106.8', radius: '150' };

describe('titik dan radius', () => {
  it('pasangan terisi menjadi angka; radius integer', () => {
    assert.deepEqual(validasiTitik(titikSah).badan, { lintang: -6.2, bujur: 106.8, radius_m: 150 });
    assert.deepEqual(validasiTitik({ lintang: '-6,2', bujur: ' 106,8 ', radius: '50' }).badan, { lintang: -6.2, bujur: 106.8, radius_m: 50 });
  });

  it('pasangan kosong keduanya dikirim null; satu terisi ditolak', () => {
    assert.deepEqual(validasiTitik({ lintang: '', bujur: '', radius: '150' }).badan, { lintang: null, bujur: null, radius_m: 150 });
    assert.match(validasiTitik({ lintang: '1', bujur: '', radius: '150' }).galat.bujur, /wajib/);
    assert.match(validasiTitik({ lintang: '', bujur: '1', radius: '150' }).galat.lintang, /wajib/);
  });

  it('batas lintang dan bujur', () => {
    assert.ok(validasiTitik({ ...titikSah, lintang: '90' }).badan);
    assert.ok(validasiTitik({ ...titikSah, lintang: '-90' }).badan);
    assert.ok(validasiTitik({ ...titikSah, bujur: '180' }).badan);
    assert.ok(validasiTitik({ ...titikSah, bujur: '-180' }).badan);
    assert.ok(validasiTitik({ ...titikSah, lintang: '90.01' }).galat.lintang);
    assert.ok(validasiTitik({ ...titikSah, lintang: '-90.01' }).galat.lintang);
    assert.ok(validasiTitik({ ...titikSah, bujur: '180.01' }).galat.bujur);
    assert.ok(validasiTitik({ ...titikSah, bujur: '-180.01' }).galat.bujur);
    assert.ok(validasiTitik({ ...titikSah, lintang: 'abc' }).galat.lintang);
    assert.ok(validasiTitik({ ...titikSah, bujur: '1e2' }).galat.bujur);
  });

  it('radius 50 sampai 1000, bilangan bulat', () => {
    assert.equal(RADIUS.bawaan, 150);
    for (const baik of ['50', '150', '1000']) assert.ok(validasiTitik({ ...titikSah, radius: baik }).badan, baik);
    for (const buruk of ['49', '1001', '', '100.5', '-100', 'abc']) assert.ok(validasiTitik({ ...titikSah, radius: buruk }).galat.radius, buruk);
  });

  it('isian dari server; radius kosong memakai bawaan', () => {
    assert.deepEqual(isianTitik({ lintang: -6.2, bujur: 106.8, radius_m: 200 }), { lintang: '-6.2', bujur: '106.8', radius: '200' });
    assert.deepEqual(isianTitik({ lintang: null, bujur: null, radius_m: null }), { lintang: '', bujur: '', radius: '150' });
    assert.deepEqual(isianTitik(undefined), { lintang: '', bujur: '', radius: '150' });
  });

  it('peringatan akurasi hanya di atas 100 m', () => {
    assert.equal(peringatanAkurasi(100), null);
    assert.match(peringatanAkurasi(100.5), /kurang baik/);
    assert.equal(peringatanAkurasi(undefined), null);
    assert.equal(teksAkurasi(12.4), 'Akurasi sekitar 12 meter.');
    assert.equal(teksAkurasi(null), null);
  });

  it('tautan peta hanya untuk titik lengkap', () => {
    assert.match(tautanPeta('-6.2', '106.8'), /^https:\/\/www\.openstreetmap\.org\//);
    assert.equal(tautanPeta('', '106.8'), null);
    assert.equal(tautanPeta('91', '106.8'), null);
  });
});

describe('objek jam', () => {
  const isian = { ...isianJamBawaan() };

  it('bawaan: 07:00 sampai 15:00, toleransi 15, Senin sampai Jumat', () => {
    assert.deepEqual(isianJamBawaan(), { jam_masuk: '07:00', jam_pulang: '15:00', toleransi_menit: '15', hari_kerja: [1, 2, 3, 4, 5] });
    assert.deepEqual(HARI_KERJA_BAWAAN, [1, 2, 3, 4, 5]);
  });

  it('jam masuk harus sebelum jam pulang', () => {
    assert.ok(validasiJam({ ...isian, jam_pulang: '07:00' }).galat.jam_pulang);
    assert.ok(validasiJam({ ...isian, jam_pulang: '06:00' }).galat.jam_pulang);
    assert.deepEqual(validasiJam({ ...isian, jam_pulang: '07:01' }, { denganBatas: false }).galat, {});
    assert.ok(validasiJam({ ...isian, jam_masuk: '' }).galat.jam_masuk);
    assert.ok(validasiJam({ ...isian, jam_pulang: '24:00' }).galat.jam_pulang);
  });

  it('toleransi 0 sampai 1439', () => {
    for (const baik of ['0', '15', '1439']) assert.ok(validasiJam({ ...isian, toleransi_menit: baik }).badan, baik);
    for (const buruk of ['1440', '-1', '', '1.5', 'x']) assert.ok(validasiJam({ ...isian, toleransi_menit: buruk }).galat.toleransi_menit, buruk);
  });

  it('hari kerja: minimal satu, unik, urut', () => {
    assert.ok(validasiJam({ ...isian, hari_kerja: [] }).galat.hari_kerja);
    assert.deepEqual(validasiJam({ ...isian, hari_kerja: [5, 1, 1, 6] }).badan.hari_kerja, [1, 5, 6]);
    assert.deepEqual(validasiJam({ ...isian, hari_kerja: [0, 8, 3] }).badan.hari_kerja, [3]);
    assert.deepEqual(PILIHAN_HARI.map((h) => h.nilai), [1, 2, 3, 4, 5, 6, 7]);
    assert.equal(PILIHAN_HARI[0].label, 'Senin');
    assert.equal(PILIHAN_HARI[6].label, 'Minggu');
    assert.equal(teksHariKerja([5, 1, 2]), 'Senin, Selasa, Jumat');
  });

  it('jam bawaan mengirim kedua batas null; periode khusus mewajibkan keduanya berurutan', () => {
    assert.deepEqual(validasiJam(isian).badan, {
      jam_masuk: '07:00', jam_pulang: '15:00', toleransi_menit: 15, hari_kerja: [1, 2, 3, 4, 5], berlaku_mulai: null, berlaku_sampai: null,
    });
    const periode = { ...isian, berlaku_mulai: '2027-02-08', berlaku_sampai: '2027-03-09' };
    assert.equal(validasiJam(periode, { periode: true }).badan.berlaku_mulai, '2027-02-08');
    assert.equal(validasiJam(periode, { periode: true }).badan.berlaku_sampai, '2027-03-09');
    assert.ok(validasiJam({ ...periode, berlaku_mulai: '' }, { periode: true }).galat.berlaku_mulai);
    assert.ok(validasiJam({ ...periode, berlaku_sampai: '' }, { periode: true }).galat.berlaku_sampai);
    assert.ok(validasiJam({ ...periode, berlaku_sampai: '2027-02-07' }, { periode: true }).galat.berlaku_sampai);
    assert.ok(validasiJam({ ...periode, berlaku_mulai: '2027-02-30' }, { periode: true }).galat.berlaku_mulai);
    assert.equal(validasiJam({ ...periode, berlaku_sampai: '2027-02-08' }, { periode: true }).galat.berlaku_sampai, undefined);
  });

  it('isian dari server memangkas jam dan mengenali jam bawaan', () => {
    const dariServer = { id: 'u1', jam_masuk: '07:00:00', jam_pulang: '15:30:00', toleransi_menit: 10, hari_kerja: [5, 1], berlaku_mulai: null, berlaku_sampai: null };
    assert.deepEqual(isianJam(dariServer), {
      jam_masuk: '07:00', jam_pulang: '15:30', toleransi_menit: '10', hari_kerja: [1, 5], berlaku_mulai: '', berlaku_sampai: '',
    });
    assert.equal(adalahJamBawaan(dariServer), true);
    assert.equal(adalahJamBawaan({ ...dariServer, berlaku_mulai: '2027-02-08', berlaku_sampai: '2027-03-09' }), false);
  });
});

describe('badan PUT /pengaturan', () => {
  const jam = isianJamBawaan();

  it('perubahan titik saja tidak mengirim jam_kerja (server mempertahankan objek jam)', () => {
    const { badan } = susunBadanPengaturan({ titik: titikSah, jam, jamAwal: { ...jam } });
    assert.deepEqual(badan, { lintang: -6.2, bujur: 106.8, radius_m: 150 });
    assert.equal(Object.hasOwn(badan, 'jam_kerja'), false);
  });

  it('jam berubah dikirim di jam_kerja; toleransi hanya di dalam jam_kerja', () => {
    const { badan } = susunBadanPengaturan({ titik: titikSah, jam: { ...jam, jam_masuk: '06:30', toleransi_menit: '5' }, jamAwal: jam });
    assert.deepEqual(badan.jam_kerja, { jam_masuk: '06:30', jam_pulang: '15:00', toleransi_menit: 5, hari_kerja: [1, 2, 3, 4, 5] });
    assert.equal(Object.hasOwn(badan, 'toleransi_menit'), false);
    assert.equal(Object.hasOwn(badan.jam_kerja, 'berlaku_mulai'), false);
  });

  it('kesalahan titik atau jam menghalangi badan; galat jam diberi awalan', () => {
    assert.equal(susunBadanPengaturan({ titik: { ...titikSah, radius: '10' }, jam, jamAwal: jam }).badan, null);
    const hasil = susunBadanPengaturan({ titik: titikSah, jam: { ...jam, jam_pulang: '06:00' }, jamAwal: jam });
    assert.equal(hasil.badan, null);
    assert.ok(hasil.galat.jam_jam_pulang);
  });

  it('pasangan titik kosong keduanya dikirim null', () => {
    assert.deepEqual(susunBadanPengaturan({ titik: { lintang: '', bujur: '', radius: '200' }, jam, jamAwal: jam }).badan, { lintang: null, bujur: null, radius_m: 200 });
  });

  it('sekolah tanpa jam bawaan (jamAwal null): jam_kerja hanya bila dipilih diatur', () => {
    assert.equal(Object.hasOwn(susunBadanPengaturan({ titik: titikSah, jam, jamAwal: null }).badan, 'jam_kerja'), false);
    const diatur = susunBadanPengaturan({ titik: titikSah, jam, jamAwal: null, aturJam: true }).badan;
    assert.deepEqual(diatur.jam_kerja, { jam_masuk: '07:00', jam_pulang: '15:00', toleransi_menit: 15, hari_kerja: [1, 2, 3, 4, 5] });
    assert.ok(susunBadanPengaturan({ titik: titikSah, jam: { ...jam, jam_pulang: '06:00' }, jamAwal: null, aturJam: true }).galat.jam_jam_pulang);
  });

  it('jamSama mengabaikan urutan hari', () => {
    assert.equal(jamSama(jam, { ...jam, hari_kerja: [5, 4, 3, 2, 1] }), true);
    assert.equal(jamSama(jam, { ...jam, hari_kerja: [1, 2, 3, 4] }), false);
    assert.equal(jamSama(jam, { ...jam, toleransi_menit: ' 15 ' }), true);
  });
});
