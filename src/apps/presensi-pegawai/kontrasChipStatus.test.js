// Kontras chip status presensi pada tema terang: teks 4,5:1 di atas latar chip, tepi 3:1 di atas putih (WCAG 1.4.11).
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rasioKontras } from '../../theme/kontras.js';
import { STATUS_PRESENSI, tokenChipStatus } from './aturanPresensi.js';

registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { baselightTheme } = await import('../../theme/DefaultColors.jsx');
const { palette } = baselightTheme;
const PUTIH = '#ffffff';

// 'success.light' -> '#E6FFFA'; 'grey.400' -> palette.grey[400]; 'text.primary'.
const warna = (token) => {
  const [kelompok, kunci] = token.split('.');
  const nilai = palette[kelompok]?.[kunci];
  assert.match(String(nilai), /^#[0-9a-f]{6}$/i, `${token} harus berupa heks di tema terang`);
  return nilai;
};

describe('kontras chip status presensi', () => {
  it('teks gelap terbaca (>= 4,5:1) di atas latar chip untuk semua status', () => {
    for (const status of [...STATUS_PRESENSI, 'ASING']) {
      const t = tokenChipStatus(status);
      assert.ok(rasioKontras(warna(t.teks), warna(t.latar)) >= 4.5, status);
    }
  });

  it('tepi chip terlihat (>= 3:1) di atas putih untuk semua status, termasuk Terlambat', () => {
    for (const status of [...STATUS_PRESENSI, 'ASING']) {
      const t = tokenChipStatus(status);
      assert.ok(rasioKontras(warna(t.tepi), PUTIH) >= 3, `${status}: ${t.tepi} ${rasioKontras(warna(t.tepi), PUTIH).toFixed(2)}`);
    }
    assert.equal(tokenChipStatus('TERLAMBAT').tepi, 'warning.garis');
  });

  it('kontrol positif: amber utama gagal 3:1 sehingga uji ini memang menangkap tepi yang salah', () => {
    assert.ok(rasioKontras(palette.warning.main, PUTIH) < 3);
    assert.ok(rasioKontras(palette.warning.garis, PUTIH) >= 5);
  });
});
