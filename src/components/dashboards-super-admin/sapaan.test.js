import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ALT_GAMBAR_SAPAAN,
  SAPAAN_DASAR,
  SAPAAN_PENUTUP,
  sapaanSelamatDatang,
} from './sapaan.js';

const KATA_TERLARANG = /\b(anda|guest|welcome|back|siswa)\b|—/i;

describe('sapaanSelamatDatang', () => {
  it('menyapa dengan nama bila nama ada', () => {
    assert.equal(sapaanSelamatDatang('Budi Santoso'), 'Selamat datang kembali, Budi Santoso');
  });

  it('memangkas spasi di sekitar nama', () => {
    assert.equal(sapaanSelamatDatang('  Sari  '), 'Selamat datang kembali, Sari');
  });

  it('menyapa tanpa nama bila nama kosong, spasi, null, atau undefined', () => {
    for (const nama of ['', '   ', null, undefined, 42, {}]) {
      assert.equal(sapaanSelamatDatang(nama), 'Selamat datang kembali', `nama=${JSON.stringify(nama)}`);
    }
  });

  it('tidak memuat Guest, undefined, tanda seru berspasi, atau kata Anda', () => {
    const keluaran = [
      sapaanSelamatDatang('Budi'),
      sapaanSelamatDatang(''),
      SAPAAN_DASAR,
      SAPAAN_PENUTUP,
      ALT_GAMBAR_SAPAAN,
    ];
    for (const teks of keluaran) {
      assert.doesNotMatch(teks, KATA_TERLARANG);
      assert.doesNotMatch(teks, /undefined|null| !/);
    }
  });
});

describe('WelcomeCard memakai sapaan Indonesia', () => {
  const sumber = readFileSync(new URL('./WelcomeCard.jsx', import.meta.url), 'utf8');

  it('memanggil sapaanSelamatDatang dengan nama pengguna dan tidak memuat teks Inggris', () => {
    assert.match(sumber, /sapaanSelamatDatang\(user\?\.name\)/);
    assert.doesNotMatch(sumber, /Welcome back|alt="Welcome"|'Guest'|Harimu/);
  });

  it('memberi teks alt gambar berbahasa Indonesia', () => {
    assert.match(sumber, /alt=\{ALT_GAMBAR_SAPAAN\}/);
    assert.equal(ALT_GAMBAR_SAPAAN, 'Ilustrasi selamat datang');
  });
});
