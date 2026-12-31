// Aturan Bantuan dan Sumber Data (K3-C): teks dari server, penyaringan di sisi klien, dan sorotan. Data contoh hanya di berkas uji ini.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diperbaruiBantuan, potongSorot, saringBantuan, susunBantuan } from './aturanBantuan.js';

const JAWABAN = {
  data: {
    versi: '2026-12-15',
    kelompok: [
      {
        kunci: 'angka',
        judul: 'Arti setiap angka',
        deskripsi: 'Apa arti tiap angka.',
        butir: [
          { kunci: 'status-hari', judul: 'Status hari', arti: 'Hari masuk atau libur.', rumus: 'Kalender sekolah', sumber: 'Kalender', catatan: null },
          { kunci: 'murid-hadir', judul: 'Murid hadir', arti: '  Murid yang hadir  ', rumus: null, sumber: '', catatan: 'Terlambat ikut dihitung.' },
        ],
      },
      { kunci: 'definisi', judul: 'Definisi singkat', deskripsi: 'Istilah.', butir: [{ kunci: 'hari-sekolah', judul: 'Hari sekolah', arti: 'Hari menurut kalender.' }] },
      { kunci: 'tidak_ditampilkan', judul: 'Yang sengaja tidak ditampilkan', deskripsi: 'Alasan.', butir: [] },
    ],
    angka: { jendela_perhatian_hari_sekolah: 5, ambang_terlambat_hari: 3, jam_final: '19:00' },
  },
  meta: { zona: 'Asia/Jakarta', diperbarui_pada: '2027-01-25T04:30:00.000Z', versi: '2026-12-15' },
};

describe('susunBantuan', () => {
  const r = susunBantuan(JAWABAN);

  it('kelompok dan butir apa adanya dari server; bagian kosong menjadi null', () => {
    // Kelompok tanpa butir (di sini tidak_ditampilkan) tidak ikut: tidak ada yang dapat ditampilkan.
    assert.deepEqual(r.kelompok.map((k) => k.kunci), ['angka', 'definisi']);
    const [satu, dua] = r.kelompok[0].butir;
    assert.deepEqual([satu.id, satu.judul, satu.arti, satu.rumus, satu.sumber, satu.catatan], ['angka-status-hari', 'Status hari', 'Hari masuk atau libur.', 'Kalender sekolah', 'Kalender', null]);
    assert.deepEqual([dua.arti, dua.rumus, dua.sumber, dua.catatan], ['Murid yang hadir', null, null, 'Terlambat ikut dihitung.']);
    assert.equal(r.kelompok[1].butir[0].catatan, null);
  });

  it('angka bacaan mesin disimpan terpisah dan tidak masuk teks', () => {
    assert.equal(r.angka.ambang_terlambat_hari, 3);
  });

  it('tanggal dan jam pembaruan menurut zona sekolah', () => {
    assert.equal(r.diperbarui, 'Diperbarui 25 Januari 2027, 11.30 WIB');
  });

  it('jawaban kosong atau asing: tidak ada kelompok, tanpa galat', () => {
    assert.deepEqual(susunBantuan(undefined).kelompok, []);
    assert.deepEqual(susunBantuan({ data: { kelompok: 'x' } }).kelompok, []);
    assert.deepEqual(susunBantuan({ data: { kelompok: [null, { kunci: 'a' }] } }).kelompok, []);
    assert.deepEqual(susunBantuan({ data: {} }).angka, {});
  });

  it('butir tanpa judul dibuang; kelompok tanpa judul memakai kunci', () => {
    const k = susunBantuan({ data: { kelompok: [{ kunci: 'angka', butir: [{ kunci: 'a', arti: 'x' }, { kunci: 'b', judul: 'B', arti: 'y' }] }] } }).kelompok;
    assert.equal(k[0].judul, 'angka');
    assert.deepEqual(k[0].butir.map((b) => b.judul), ['B']);
  });
});

describe('diperbaruiBantuan', () => {
  it('tanpa waktu sah: null', () => {
    assert.equal(diperbaruiBantuan({}), null);
    assert.equal(diperbaruiBantuan({ diperbarui_pada: 'bukan waktu' }), null);
  });
});

describe('saringBantuan', () => {
  const { kelompok } = susunBantuan(JAWABAN);

  it('tanpa kata kunci: semua kelompok yang berisi', () => {
    assert.deepEqual(saringBantuan(kelompok, '  ').map((k) => k.kunci), ['angka', 'definisi']);
  });

  it('menyaring judul dan arti tanpa membedakan huruf besar; rumus dan catatan tidak dicari', () => {
    assert.deepEqual(saringBantuan(kelompok, 'HADIR').map((k) => [k.kunci, k.butir.map((b) => b.kunci)]), [['angka', ['murid-hadir']]]);
    assert.deepEqual(saringBantuan(kelompok, 'libur').map((k) => k.butir.map((b) => b.kunci)), [['status-hari']]);
    assert.deepEqual(saringBantuan(kelompok, 'Terlambat ikut'), []);
    assert.deepEqual(saringBantuan(kelompok, 'Kalender sekolah'), []);
  });

  it('karakter khusus dicari apa adanya', () => {
    assert.deepEqual(saringBantuan(kelompok, '(.*'), []);
  });
});

describe('potongSorot', () => {
  it('tanpa kata kunci satu potongan; dengan kata kunci semua kemunculan ditandai', () => {
    assert.deepEqual(potongSorot('Murid hadir', ''), [{ teks: 'Murid hadir', cocok: false }]);
    assert.deepEqual(potongSorot('Hadir dan hadir', 'hadir'), [
      { teks: 'Hadir', cocok: true }, { teks: ' dan ', cocok: false }, { teks: 'hadir', cocok: true },
    ]);
    assert.deepEqual(potongSorot('a.b', '.'), [{ teks: 'a', cocok: false }, { teks: '.', cocok: true }, { teks: 'b', cocok: false }]);
  });
});
