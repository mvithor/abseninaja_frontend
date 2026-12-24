// Lebar ponsel: saringan jenis penilaian membungkus ke baris baru, sehingga PTS dan PAS tidak tersembunyi di luar kanan.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const baca = (nama) => readFileSync(new URL(nama, import.meta.url), 'utf8');

describe('saringan jenis penilaian di ponsel', () => {
  it('dipasang pada saringan jenis dan membungkus pada lebar ponsel', () => {
    assert.match(baca('./DaftarSesi.jsx'), /className="kx-seg gr-fl pn-jenis" role="group" aria-label="Jenis penilaian"/);
    const ponsel = baca('./penilaianGuru.css').split('@media (max-width:720px){').slice(1).join('');
    const aturan = ponsel.match(/\.kp \.gp-tool \.gr-fl\.pn-jenis\{([^}]*)\}/)?.[1] ?? '';
    ['flex-wrap:wrap', 'height:auto', 'overflow-x:visible'].forEach((sifat) => assert.ok(aturan.includes(sifat), sifat));
  });
});
