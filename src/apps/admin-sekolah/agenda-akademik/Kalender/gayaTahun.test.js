import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { rasioKontras, tumpukWarna } from '../../../../theme/kontras.js';
import { WARNA_SIFAT } from '../../../agenda-akademik/aturanAgenda.js';
import { gayaHariLuarBulan, warnaKotakHari, warnaTeksSekunderHari } from './gayaTahun.js';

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

test('hari di luar bulan (.rbc-off-range): teks >= 4,5:1 di atas latar action.hover pada 6 tema x 2 mode, tanpa opacity', () => {
  const gagal = [];
  for (const mode of MODE) {
    for (const namaTema of TEMA) {
      const p = palet(mode, namaTema);
      const gaya = gayaHariLuarBulan(p);
      assert.deepEqual(Object.keys(gaya), ['color'], 'hanya warna teks; tanpa opacity atau garis');
      const rasio = rasioKontras(gaya.color, p.action.hover);
      if (rasio < 4.5) gagal.push(`${mode} ${namaTema}: ${gaya.color} di ${p.action.hover} = ${rasio.toFixed(2)}`);
    }
  }
  assert.deepEqual(gagal, []);
});

test('kontrol positif kontras luar bulan: warna lama (text.secondary dengan opacity 0,65) memang gagal 4,5:1', () => {
  // Penyebab temuan: teks sekunder lama dengan opacity 0,65 di atas latar sel luar bulan (action.hover).
  const terang = palet('light');
  const gelap = palet('dark');
  for (const p of [terang, gelap]) {
    const lama = tumpukWarna(p.text.secondary, p.action.hover, 0.65);
    assert.ok(rasioKontras(lama, p.action.hover) < 4.5, p.mode);
  }
  // Pengganti memakai warna yang sama dengan teks sekunder kotak hari tampilan Tahun.
  assert.equal(gayaHariLuarBulan(terang).color, warnaTeksSekunderHari(terang));
  assert.equal(gayaHariLuarBulan(gelap).color, warnaTeksSekunderHari(gelap));
});

test('kedua kalender Bulan memakai gayaHariLuarBulan untuk .rbc-off-range dan tidak lagi memakai opacity 0,65', () => {
  const berkas = [
    './KalenderAgenda.jsx',
    '../../../super-admin/libur-nasional/Kalender/KalenderLibur.jsx',
  ];
  for (const jalur of berkas) {
    const sumber = readFileSync(new URL(jalur, import.meta.url), 'utf8');
    assert.match(sumber, /'& \.rbc-off-range': gayaHariLuarBulan\(palette\)/, jalur);
    assert.doesNotMatch(sumber, /opacity:\s*0\.65/, jalur);
    assert.match(sumber, /import \{ gayaHariLuarBulan \} from/, jalur);
  }
});

test('chip kartu Agenda Terdekat guru (latar tipis tanpa garis): teks >= 4,5:1 untuk tiap sifat dan warna cadangan, 6 tema x 2 mode', () => {
  const gagal = [];
  const warna = [...new Set([...Object.values(WARNA_SIFAT), 'error'])];
  for (const mode of MODE) {
    for (const namaTema of TEMA) {
      const p = palet(mode, namaTema);
      for (const w of warna) {
        const { color, backgroundColor } = warnaKotakHari(p, { warna: w });
        const rasio = rasioKontras(color, backgroundColor);
        if (rasio < 4.5) gagal.push(`${mode} ${namaTema} ${w}: ${rasio.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(gagal, []);
});
