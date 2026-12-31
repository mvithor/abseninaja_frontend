// Dropdown dengan subteks (nama guru + mapel): subteks di bawah nama, pencarian memakai teks khusus `q` bila ada.
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { saringOpsi } from './umum/opsiCari.js';

const opsi = [
  { nilai: '', teks: 'Semua guru' },
  { nilai: '1', teks: 'Drs. Bambang Suryadi', sub: 'Bahasa Indonesia', q: 'Bambang Suryadi Indonesia' },
  { nilai: '2', teks: 'Sri Wahyuni, S.Pd.', sub: 'Matematika' },
];

describe('pencarian dropdown', () => {
  it('memakai q bila ada, selain itu teks tampilan', () => {
    assert.deepEqual(saringOpsi(opsi, 'indonesia').map((o) => o.nilai), ['1']);
    assert.deepEqual(saringOpsi(opsi, 'wahyuni').map((o) => o.nilai), ['2']);
    assert.deepEqual(saringOpsi(opsi, 'matematika').map((o) => o.nilai), []);
  });
});

describe('susunan baris pilihan', () => {
  const sumber = readFileSync(new URL('./umum/Dropdown.jsx', import.meta.url), 'utf8');
  it('nama tidak dipatah per huruf dan subteks tampil di bawah nama (bukan satu baris tanpa pembungkus)', () => {
    assert.doesNotMatch(sumber, /overflowWrap: 'anywhere'/);
    assert.match(sumber, /o\.sub/);
    assert.match(sumber, /flexDirection: 'column'/);
  });
  it('menu dilebarkan bila ada pilihan bersubteks', () => {
    assert.match(sumber, /LEBAR_MENU_SUB/);
  });
});
