import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { rasioKontras } from '../../../../theme/kontras.js';
import { warnaKotakHari, warnaTeksSekunderHari } from './gayaTahun.js';

// Berkas tema berakhiran .jsx tetapi tidak berisi JSX (pola kontras.test.js).
registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('../../../../theme/susunTema.js');

const MODE = ['light', 'dark'];
const TEMA = ['BLUE_THEME', 'AQUA_THEME', 'PURPLE_THEME', 'GREEN_THEME', 'CYAN_THEME', 'ORANGE_THEME'];
const palet = (mode, namaTema = 'BLUE_THEME') => susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' }).palette;

test('teks libur mingguan dan di luar semester berbeda dari teks hari biasa di kedua mode (kontrol positif tema terang)', () => {
  for (const mode of MODE) {
    const p = palet(mode);
    assert.notEqual(warnaKotakHari(p, { libur: true }).color, warnaKotakHari(p).color, mode);
    assert.notEqual(warnaKotakHari(p, { redup: true }).color, warnaKotakHari(p).color, mode);
  }
  // Penyebab temuan: di tema terang text.secondary sama dengan text.primary, jadi tidak boleh dipakai langsung.
  const terang = palet('light');
  assert.equal(terang.text.secondary, terang.text.primary);
  assert.equal(warnaTeksSekunderHari(terang), terang.grey[500]);
  assert.equal(warnaTeksSekunderHari(palet('dark')), palet('dark').text.secondary);
});

test('di luar semester dibedakan dari libur mingguan lewat latar halus, bukan opacity atau border', () => {
  for (const mode of MODE) {
    const p = palet(mode);
    const redup = warnaKotakHari(p, { redup: true });
    const libur = warnaKotakHari(p, { libur: true });
    assert.equal(redup.backgroundColor, p.action.hover, mode);
    assert.equal(libur.backgroundColor, 'transparent', mode);
    assert.deepEqual(Object.keys(redup).sort(), ['backgroundColor', 'color']);
  }
});

test('hari berisi dan hari ini mengalahkan penanda libur dan redup', () => {
  const p = palet('light');
  assert.deepEqual(warnaKotakHari(p, { warna: 'error', libur: true, redup: true }), { color: p.text.primary, backgroundColor: p.error.light });
  assert.deepEqual(warnaKotakHari(p, { hariIni: true, warna: 'error', libur: true }), { color: p.primary.contrastText, backgroundColor: p.primary.main });
});

test('kontras akhir teks kotak hari >= 4,5:1 di semua tema dan mode (hari biasa, libur mingguan, di luar semester, hari ini)', () => {
  const gagal = [];
  for (const mode of MODE) {
    for (const namaTema of TEMA) {
      const p = palet(mode, namaTema);
      const kartu = p.background.paper;
      const kasus = {
        biasa: {}, libur: { libur: true }, redup: { redup: true }, hariIni: { hariIni: true },
        ...Object.fromEntries(['error', 'success', 'warning', 'info'].map((w) => [`isi ${w}`, { warna: w }])),
      };
      for (const [nama, opsi] of Object.entries(kasus)) {
        const { color, backgroundColor } = warnaKotakHari(p, opsi);
        const latar = backgroundColor === 'transparent' ? kartu : backgroundColor;
        const rasio = rasioKontras(color, latar);
        if (rasio < 4.5) gagal.push(`${mode} ${namaTema} ${nama}: ${color} di ${latar} = ${rasio.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(gagal, []);
});

test('nilai pasti tema BLUE: libur mingguan 5,48:1 di atas putih (terang)', () => {
  const p = palet('light', 'BLUE_THEME');
  assert.equal(warnaKotakHari(p, { libur: true }).color.toLowerCase(), '#5a6a85');
  assert.ok(rasioKontras('#5A6A85', '#ffffff') > 5.4);
});
