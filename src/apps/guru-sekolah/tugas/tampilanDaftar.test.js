// Tata letak daftar `.gr-tl`: kolom ikon hanya untuk daftar berikon, dan teks berisi nama berkas panjang membungkus.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const baca = (jalur) => readFileSync(new URL(`../../../${jalur}`, import.meta.url), 'utf8');
const aturan = (jalur) => [...baca(jalur).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(([, pemilih, isi]) => ({ pemilih: pemilih.split(',').map((p) => p.trim()), isi }));
const GURU = 'apps/guru-sekolah/desain/guru.css';

describe('baris daftar tanpa ikon', () => {
  it('tidak memakai kolom ikon, jadi teks panjang tidak ditimpa tautan atau label di kanan', () => {
    const kolom = aturan(GURU).filter((a) => a.pemilih.includes('.kp .gr-tl li') && a.isi.includes('grid-template-columns'));
    assert.ok(kolom.length > 0);
    kolom.forEach((a) => assert.doesNotMatch(a.isi, /grid-template-columns:\s*auto/));
    assert.ok(!aturan(GURU).some((a) => a.pemilih.includes('.kp .gr-tl .rt') && a.isi.includes('grid-column')), 'grid-column 1/3 membuat kolom kedua');
  });

  it('daftar berikon tetap tiga kolom di layar lebar dan dua di ponsel; hanya daftar itu yang ditandai', () => {
    const berikon = aturan(GURU).filter((a) => a.pemilih.includes('.kp .gr-tl.gr-ik li')).map((a) => a.isi);
    assert.deepEqual(berikon.map((isi) => isi.match(/grid-template-columns:([^;]+)/)?.[1]), ['auto minmax(0,1fr) auto', 'auto minmax(0,1fr)']);
    const DAFTAR = [
      'apps/guru-sekolah/dasbor/KartuPerangkatDasbor.jsx', 'apps/guru-sekolah/tugas/HasilKirim.jsx',
      'apps/guru-sekolah/piket/DasborPiket.jsx', 'views/apps/guru-sekolah/TugasPage.jsx',
    ];
    DAFTAR.forEach((jalur) => {
      const isi = baca(jalur);
      assert.equal(/className="gr-tl gr-ik"/.test(isi), isi.includes('<TiGuru'), jalur);
    });
  });
});

describe('nama berkas tanpa spasi', () => {
  [
    [GURU, '.kp .gr-tl .nm'],
    ['apps/guru-sekolah/penilaian-bersama/penilaian.css', '.kp .pn-ket'],
    ['apps/guru-sekolah/tugas/tugas.css', '.kp .tg-galat'],
  ].forEach(([jalur, pemilih]) => {
    it(`${pemilih} membungkus di mana saja`, () => {
      assert.ok(aturan(jalur).some((a) => a.pemilih.includes(pemilih) && /overflow-wrap:\s*anywhere/.test(a.isi)));
    });
  });
});
