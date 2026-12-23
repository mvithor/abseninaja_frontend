import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUTIR_MASSAL_MAKS, NAMA_LIBUR_CADANGAN, batasTahun, isianLibur, namaLiburTampil, peringatanTanggal, susunBadanLibur, uraiTempelan, validasiLibur,
} from './aturanLiburNasional.js';
import { geserHari } from './aturanAgenda.js';

describe('isian satu libur', () => {
  it('isian kosong meminta tanggal dan nama', () => {
    assert.deepEqual(Object.keys(validasiLibur(isianLibur(null))).sort(), ['nama', 'tanggal']);
  });

  it('badan sesuai kontrak; semua sekolah dikirim null', () => {
    const isian = { tanggal: '2026-12-25', jenis: 'LIBUR_NASIONAL', nama: ' Hari Raya Natal ', berlaku_naungan: '' };
    assert.deepEqual(validasiLibur(isian), {});
    assert.deepEqual(susunBadanLibur(isian), {
      tanggal: '2026-12-25', jenis: 'LIBUR_NASIONAL', nama: 'Hari Raya Natal', berlaku_naungan: null,
    });
    assert.equal(susunBadanLibur({ ...isian, berlaku_naungan: 'KEMENAG' }).berlaku_naungan, 'KEMENAG');
  });

  it('sumber yang sudah ada ikut dikirim saat edit; nama minimal 3 huruf', () => {
    const isian = isianLibur({ tanggal: '2026-12-25', nama: 'Natal', jenis: 'LIBUR_NASIONAL', sumber: 'SKB 3 Menteri' });
    assert.equal(susunBadanLibur(isian).sumber, 'SKB 3 Menteri');
    assert.ok(validasiLibur({ ...isian, nama: 'ab' }).nama);
  });

  it('tahun yang diterima: tahun lalu sampai dua tahun ke depan', () => {
    assert.deepEqual(batasTahun('2026-12-11'), { min: 2025, maks: 2028 });
  });
});

describe('tempel massal', () => {
  it('menerima titik koma, tab, dan garis tegak; dua bentuk tanggal; jenis dan cakupan opsional', () => {
    const teks = [
      '2027-01-01; Tahun Baru Masehi',
      '',
      '08/02/2027\tCuti Bersama Imlek, 2578\tcuti bersama',
      '9-3-2027 | Isra Mikraj | libur nasional | Kemenag',
    ].join('\r\n');
    const { butir, galat } = uraiTempelan(teks);
    assert.deepEqual(galat, []);
    assert.deepEqual(butir, [
      { tanggal: '2027-01-01', jenis: 'LIBUR_NASIONAL', nama: 'Tahun Baru Masehi', berlaku_naungan: null },
      { tanggal: '2027-02-08', jenis: 'CUTI_BERSAMA', nama: 'Cuti Bersama Imlek, 2578', berlaku_naungan: null },
      { tanggal: '2027-03-09', jenis: 'LIBUR_NASIONAL', nama: 'Isra Mikraj', berlaku_naungan: 'KEMENAG' },
    ]);
  });

  it('baris salah disebut dengan nomornya', () => {
    const { galat } = uraiTempelan([
      '2027-01-01; Tahun Baru',
      'tanpa pemisah',
      '31/02/2027; Tidak ada',
      '2027-01-02; ',
      '2027-01-03; Nama; libur daerah',
      '2027-01-04; Nama; cuti; swasta',
      '2027-01-05; Nama; cuti; semua; lebih',
    ].join('\n'));
    assert.deepEqual(galat.map((g) => g.split(':')[0]), ['Baris 2', 'Baris 3', 'Baris 4', 'Baris 5', 'Baris 6', 'Baris 7']);
  });

  it('baris kembar (tanggal, jenis, cakupan sama) ditolak; beda cakupan boleh', () => {
    assert.equal(uraiTempelan('2027-01-01; Satu\n2027-01-01; Dua').galat.length, 1);
    assert.equal(uraiTempelan('2027-01-01; Satu\n2027-01-01; Dua; libur; kemenag').galat.length, 0);
  });

  it(`maksimal ${BUTIR_MASSAL_MAKS} butir`, () => {
    const baris = (n) => Array.from({ length: n }, (_, i) => `${geserHari('2027-01-01', i)}; Libur ${i}`).join('\n');
    assert.equal(uraiTempelan(baris(BUTIR_MASSAL_MAKS)).galat.length, 0);
    assert.match(uraiTempelan(baris(BUTIR_MASSAL_MAKS + 1)).galat[0], /Maksimal 60/);
  });

  it('teks kosong: tidak ada butir dan tidak ada galat', () => {
    assert.deepEqual(uraiTempelan(' \n\n'), { butir: [], galat: [] });
  });
});

describe('kehati-hatian tanggal', () => {
  const hariIni = '2026-12-11';

  it('lampau, hari ini, dan sampai tujuh hari ke depan meminta konfirmasi', () => {
    assert.match(peringatanTanggal(['2026-12-10'], hariIni), /sudah lewat: 10 Des 2026/);
    assert.match(peringatanTanggal(['2026-12-11'], hariIni), /7 hari ke depan: 11 Des 2026/);
    assert.match(peringatanTanggal(['2026-12-18'], hariIni), /7 hari ke depan: 18 Des 2026/);
  });

  it('delapan hari ke depan atau lebih tidak', () => {
    assert.equal(peringatanTanggal(['2026-12-19', '2027-05-01'], hariIni), null);
    assert.equal(peringatanTanggal([''], hariIni), null);
  });

  it('banyak tanggal diringkas', () => {
    const teks = peringatanTanggal(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'], hariIni);
    assert.match(teks, /dan 2 tanggal lain/);
  });
});

describe('nama libur untuk ditampilkan', () => {
  it('nama berisi dipakai (dirapikan spasinya)', () => {
    assert.equal(namaLiburTampil('Tahun Baru Masehi'), 'Tahun Baru Masehi');
    assert.equal(namaLiburTampil('  Idul Fitri '), 'Idul Fitri');
  });

  it('null, undefined, kosong, dan hanya spasi memakai nama cadangan, tidak pernah kata "null"', () => {
    for (const kosong of [null, undefined, '', '   ']) {
      assert.equal(namaLiburTampil(kosong), NAMA_LIBUR_CADANGAN);
    }
    assert.equal(NAMA_LIBUR_CADANGAN, 'Libur nasional');
    assert.doesNotMatch(namaLiburTampil(null), /null/i);
  });

  it('nama berupa teks "null" yang sungguhan tidak diganti (kontrol positif)', () => {
    assert.equal(namaLiburTampil('null'), 'null');
  });
});
