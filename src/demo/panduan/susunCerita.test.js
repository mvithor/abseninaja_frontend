// Aturan data Panduan alur: data rusak, pengelompokan per peran, dan penanda sudah dibuka.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bacaDibuka, kelompokkanPerPeran, rapikanCerita, rapikanTanggal, simpanDibuka } from './susunCerita.js';

const asliSimpanan = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
const pasangSimpanan = (deskriptor) => Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, ...deskriptor });
after(() => {
  if (asliSimpanan) Object.defineProperty(globalThis, 'sessionStorage', asliSimpanan);
  else delete globalThis.sessionStorage;
});

const cerita = (lain) => ({
  id: 'a', judul: 'Judul', ringkas: 'Ringkas', peran: 'guru', tanggal: '2026-12-16', jalur: '/dashboard/guru-sekolah', ...lain,
});

describe('rapikanCerita', () => {
  it('bukan array menjadi daftar kosong', () => {
    for (const nilai of [undefined, null, {}, 'x', 3]) assert.deepEqual(rapikanCerita(nilai), []);
  });

  it('membuang butir tanpa judul dan mengosongkan kolom yang rusak', () => {
    const [butir, ...sisa] = rapikanCerita([
      { judul: ' Absen ', ringkas: null, peran: 7, tanggal: 'kemarin', jalur: undefined },
      null, undefined, 'teks', {}, { judul: '   ' }, { judul: 12 },
    ]);
    assert.equal(sisa.length, 0);
    assert.equal(butir.judul, 'Absen');
    assert.deepEqual([butir.ringkas, butir.peran, butir.tanggal, butir.menu, butir.bisaDibuka], ['', '', '', '', false]);
    assert.equal(butir.kunci, '|Absen|');
  });

  it('jalur "/..." dapat dibuka; nama menu tampil tanpa tautan; "//" dan tanpa peran tidak dapat dibuka', () => {
    const [tautan, menu, luar, tanpaPeran] = rapikanCerita([
      cerita(), cerita({ id: 'b', jalur: 'Rekap Absensi' }), cerita({ id: 'c', jalur: '//contoh.test' }), cerita({ id: 'd', peran: '' }),
    ]);
    assert.deepEqual([tautan.bisaDibuka, tautan.menu], [true, '']);
    assert.deepEqual([menu.bisaDibuka, menu.menu], [false, 'Rekap Absensi']);
    assert.equal(luar.bisaDibuka, false);
    assert.equal(tanpaPeran.bisaDibuka, false);
  });

  it('meneruskan objek asli dan memakai id angka sebagai kunci', () => {
    const asli = cerita({ id: 5 });
    const [butir] = rapikanCerita([asli]);
    assert.equal(butir.asli, asli);
    assert.equal(butir.kunci, '5');
  });
});

describe('rapikanTanggal', () => {
  it('tanggal sah tampil lengkap tanpa bergeser zona; selain itu kosong', () => {
    assert.equal(rapikanTanggal('2026-12-16'), 'Rabu, 16 Desember 2026');
    for (const nilai of ['2026-02-30', '2026-13-01', '16-12-2026', '', null, undefined, 20261216]) {
      assert.equal(rapikanTanggal(nilai), '', String(nilai));
    }
  });
});

describe('kelompokkanPerPeran', () => {
  const daftarPeran = [{ peran: 'kepala-sekolah', label: 'Kepala sekolah' }, { peran: 'guru', label: 'Guru' }, null, { label: 'x' }];
  const butir = rapikanCerita([
    cerita({ id: 1, peran: '' }), cerita({ id: 2, peran: 'guru' }), cerita({ id: 3, peran: 'waka-kurikulum' }),
    cerita({ id: 4, peran: 'kepala-sekolah' }), cerita({ id: 5, peran: 'guru' }),
  ]);
  const susun = (aktif) => kelompokkanPerPeran(butir, daftarPeran, aktif).map((k) => [k.label, k.aktif, k.cerita.map((c) => c.kunci)]);

  it('peran aktif di atas, lalu urutan daftarPeran, peran tak terdaftar, dan tanpa peran', () => {
    assert.deepEqual(susun('guru'), [
      ['Guru', true, ['2', '5']], ['Kepala sekolah', false, ['4']], ['Waka kurikulum', false, ['3']], ['Peran lain', false, ['1']],
    ]);
  });

  it('belum masuk: tidak ada peran aktif; daftarPeran rusak tetap berlabel', () => {
    assert.deepEqual(susun(null).map(([label, aktif]) => [label, aktif]), [
      ['Kepala sekolah', false], ['Guru', false], ['Waka kurikulum', false], ['Peran lain', false],
    ]);
    assert.deepEqual(kelompokkanPerPeran(butir, undefined, undefined).map((k) => k.label), ['Guru', 'Waka kurikulum', 'Kepala sekolah', 'Peran lain']);
  });
});

describe('penanda sudah dibuka', () => {
  it('disimpan di sessionStorage dan terbaca lagi; isi rusak diabaikan', () => {
    const isi = new Map();
    pasangSimpanan({ value: { getItem: (k) => isi.get(k) ?? null, setItem: (k, v) => isi.set(k, v) } });
    assert.equal(bacaDibuka().size, 0);
    simpanDibuka(new Set(['a', 'b']));
    assert.deepEqual([...bacaDibuka()], ['a', 'b']);
    for (const rusak of ['{', '{"a":1}', '[1,null]']) {
      isi.set([...isi.keys()][0], rusak);
      assert.equal(bacaDibuka().size, 0, rusak);
    }
  });

  it('penyimpanan diblokir tidak melempar', () => {
    pasangSimpanan({ get: () => { throw new Error('SecurityError'); } });
    assert.equal(bacaDibuka().size, 0);
    assert.doesNotThrow(() => simpanDibuka(new Set(['a'])));
  });
});
