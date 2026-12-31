// Aturan murni halaman Tenggat dan teks waktu permintaan buka kunci.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  geserBulan, mintaPerJenis, pilihanAwal, pratinjauTenggat, selBulan, susunBaris, tambahHari, unggahanPerJenis,
} from './aturanTenggat.js';
import { teksDiminta, teksLewat, teksTenggat, umurPermintaan } from '../perangkat-ajar/PermintaanBukaKunci/waktuPermintaan.js';

const jenis = (kode) => ({ kode, label: kode.toUpperCase(), label_singkat: kode });
const tenggat = (kode, tanggal) => ({
  id: kode, jenis: jenis(kode), tanggal_deadline: tanggal, jam_deadline: '23:59', deadline: `${tanggal}T23:59:00+07:00`,
});
const konteks = { hariIni: '2026-12-20', sekarang: new Date('2026-12-20T10:00:00+07:00') };

describe('baris per jenis', () => {
  const baris = susunBaris({
    ...konteks,
    jenisList: ['a', 'b', 'c', 'd'].map(jenis),
    deadlineList: [tenggat('a', '2027-01-04'), tenggat('b', '2026-11-30'), tenggat('c', '2026-12-23'), tenggat('z', '2026-12-20')],
  });

  it('urut tanggal, yang belum diatur di akhir, jenis nonaktif bertenggat tetap tampil', () => {
    assert.deepEqual(baris.map((b) => b.kode), ['b', 'z', 'c', 'a', 'd']);
  });

  it('status dan sisa waktu', () => {
    assert.deepEqual(baris.map((b) => [b.status, b.sisa]), [
      ['K', 'Lewat 20 hari'], ['S', 'Hari ini'], ['S', '3 hari lagi'], ['J', '15 hari lagi'], ['N', ''],
    ]);
  });

  it('jam hari ini yang sudah lewat = terkunci; arsip selalu terkunci', () => {
    const malam = susunBaris({ hariIni: '2026-12-20', sekarang: new Date('2026-12-21T00:00:00+07:00'), deadlineList: [tenggat('a', '2026-12-20')] });
    assert.equal(malam[0].status, 'K');
    const arsip = susunBaris({ ...konteks, isArsip: true, deadlineList: [tenggat('a', '2027-01-04')] });
    assert.deepEqual([arsip[0].status, arsip[0].sisa], ['K', 'Semester selesai']);
  });

  it('tanggal pertama yang dibuka: terdekat yang belum lewat, arsip yang pertama, tanpa tenggat hari ini', () => {
    assert.deepEqual(pilihanAwal(baris, '2026-12-21', false), { tgl: '2026-12-23', bulan: '2026-12', kode: 'c' });
    assert.equal(pilihanAwal(baris, '2026-12-21', true).kode, 'b');
    assert.equal(pilihanAwal(baris, '2027-02-01', false).kode, 'a');
    assert.deepEqual(pilihanAwal([], '2026-12-20', false), { tgl: '2026-12-20', bulan: '2026-12', kode: null });
  });
});

describe('kalender', () => {
  it('pekan mulai Senin dan geser lintas tahun', () => {
    const des = selBulan('2026-12');
    assert.equal(des.kosong, 1);
    assert.equal(des.hari.length, 31);
    assert.equal(geserBulan('2026-12', 1), '2027-01');
    assert.equal(geserBulan('2027-01', -1), '2026-12');
    assert.equal(tambahHari('2026-12-30', 3), '2027-01-02');
  });
});

describe('hitungan pelengkap', () => {
  it('sudah mengunggah per jenis dari ringkasan server', () => {
    const peta = unggahanPerJenis({ per_jenis: [{ jenis: jenis('a'), ringkasan: { total: 8, belum_unggah: 2 } }] });
    assert.deepEqual(peta.get('a'), { ada: 6, total: 8, belum: 2, persen: 75 });
    assert.equal(unggahanPerJenis(null).size, 0);
  });

  it('guru peminta buka kunci dihitung sekali per jenis; antrean terpotong tidak dihitung', () => {
    const list = [{ jenis: { kode: 'a' }, guru: { id: 1 } }, { jenis: { kode: 'a' }, guru: { id: 1 } }, { jenis: { kode: 'a' }, guru: { id: 2 } }];
    assert.equal(mintaPerJenis({ list, total: 3 }).get('a'), 2);
    assert.equal(mintaPerJenis({ list, total: 4 }).size, 0);
    assert.equal(mintaPerJenis(null).size, 0);
  });
});

describe('pratinjau batas', () => {
  const sekarang = new Date(2026, 11, 20, 10, 0);
  const uji = (tanggal, jam) => pratinjauTenggat({ tanggal, jam, hariIni: '2026-12-20', sekarang });

  it('isian belum lengkap tanpa pratinjau', () => {
    assert.equal(uji(null, '23:59'), null);
    assert.equal(uji('2026-12-22', ''), null);
  });

  it('mendatang menyebut hari dan jarak; yang sudah lewat memperingatkan', () => {
    const depan = uji('2026-12-22', '23:59');
    assert.equal(depan.tebal, 'Selasa, 22 Des 2026 pukul 23.59');
    assert.equal(depan.sesudah, ' (2 hari lagi).');
    assert.equal(uji('2026-12-20', '23:59').sesudah, ' (hari ini).');
    assert.match(uji('2026-12-19', '23:59').sebelum, /^Tanggal ini sudah lewat/);
    assert.match(uji('2026-12-20', '09:00').sebelum, /^Waktu ini sudah lewat/);
  });
});

describe('waktu permintaan buka kunci menurut zona sekolah', () => {
  it('umur, waktu diminta, dan tenggat', () => {
    // 23.30 UTC tanggal 15 = tanggal 16 di Jakarta.
    assert.deepEqual(umurPermintaan('2026-12-15T23:30:00Z', '2026-12-20', 'Asia/Jakarta'), { hari: 4, lama: true });
    assert.deepEqual(umurPermintaan('2026-12-19T08:00:00+07:00', '2026-12-20', 'Asia/Jakarta'), { hari: 1, lama: false });
    assert.equal(umurPermintaan(null, '2026-12-20', 'Asia/Jakarta'), null);
    assert.equal(teksDiminta('2026-12-20T06:40:00Z', 'Asia/Jakarta'), '20 Des, 13.40');
    assert.equal(teksTenggat('2026-11-30T23:59:00+07:00', 'Asia/Jakarta'), 'Tenggat 30 Nov 2026, 23.59');
    assert.equal(teksTenggat(null, 'Asia/Jakarta'), 'Belum ada tenggat');
  });

  it('lewat berapa hari', () => {
    const sekarang = new Date('2026-12-20T10:00:00+07:00');
    const lewat = (t) => teksLewat(t, '2026-12-20', 'Asia/Jakarta', sekarang);
    assert.equal(lewat('2026-11-30T23:59:00+07:00'), 'lewat 20 hari');
    assert.equal(lewat('2026-12-20T08:00:00+07:00'), 'lewat hari ini');
    assert.equal(lewat('2026-12-20T23:59:00+07:00'), 'belum lewat');
    assert.equal(lewat(null), '');
  });
});
