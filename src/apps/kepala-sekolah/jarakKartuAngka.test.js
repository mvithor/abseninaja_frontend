// Keputusan pemilik 16 Des: judul dan nilai pada kartu angka (ubin kh-it dan kartu besar kh-hero) diberi jarak vertikal.
// Nilai sebelumnya: ubin 0 px (judul langsung di atas nilai), kartu besar 2 px. Ukuran huruf, ikon, radius, warna, dan padding tetap.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./desain/kh.css', import.meta.url), 'utf8');

describe('jarak judul ke nilai pada kartu angka bersama', () => {
  it('ubin kh-it: nilai berjarak 4 px dari judul', () => {
    assert.match(css, /\.kp \.kh-it \.tx b\{[^}]*margin-top:4px/);
  });

  it('kartu besar kh-hero: nilai berjarak 6 px dari judul, 4 px ke keterangan', () => {
    assert.match(css, /\.kp \.kh-hero b\{[^}]*margin:6px 0 4px/);
  });

  it('ukuran huruf, padding, dan radius tidak berubah', () => {
    assert.match(css, /\.kp \.kh-it \.tx b\{[^}]*font:600 22px\/1\.15 'Poppins'/);
    assert.match(css, /\.kh-it\{display:flex;align-items:center;gap:14px;padding:12px 18px;[^}]*border-radius:var\(--r-btn\)/);
    assert.match(css, /\.kp \.kh-hero\{[^}]*padding:18px 22px/);
    assert.match(css, /\.kp \.kh-hero b\{[^}]*font:600 34px\/1\.1 'Poppins'/);
  });
});
