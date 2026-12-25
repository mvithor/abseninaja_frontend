// Lebar ponsel: tab Penilaian dibagi tiga kolom dan membungkus, sehingga "Dari tugas" tidak tersembunyi di luar kanan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const baca = (nama) => readFileSync(new URL(nama, import.meta.url), 'utf8');

describe('tab penilaian di ponsel', () => {
  it('dipasang di halaman daftar dan membungkus pada wadah sempit', () => {
    assert.match(baca('../../../views/apps/guru-sekolah/PenilaianPage.jsx'), /className="kx-seg pn-tab" role="group"/);
    const sempit = baca('./penilaianGuru.css').split('@container pnx (max-width:640px){')[1] ?? '';
    const aturan = sempit.match(/\.kp \.pnx \.kx-seg\.pn-tab\{([^}]*)\}/)?.[1] ?? '';
    ['display:grid', 'grid-template-columns:repeat(3,minmax(0,1fr))', 'height:auto', 'overflow:visible'].forEach((sifat) => assert.ok(aturan.includes(sifat), sifat));
  });
});
