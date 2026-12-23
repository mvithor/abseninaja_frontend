// Sumber gaya dropdown pilihan: terpasang di semua perakit tema, warnanya terbaca, dan menu aksi tidak tersentuh.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rasioKontras, tumpukWarna } from './kontras.js';
import { MEREK } from './admin/token.js';

registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('./susunTema.js');
const { susunTemaAdmin } = await import('./admin/susunTemaAdmin.js');
const { buatTemaLad } = await import('../apps/guru-lad/gaya/bangunTema.js');
const { warnaPilihan } = await import('./gayaDropdown.js');

const tema = (mode, namaTema = 'BLUE_THEME') => susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' });
const BARIS = '&[role="option"]';
const baris = (t) => t.components.MuiMenuItem.styleOverrides.root[BARIS];
const opsi = (t) => t.components.MuiAutocomplete.styleOverrides.listbox['& .MuiAutocomplete-option'];

describe('gaya dropdown pilihan', () => {
  const terang = tema('light');
  const admin = susunTemaAdmin(terang);
  const semua = { dasar: terang, gelap: tema('dark'), oranye: tema('light', 'ORANGE_THEME'), admin, lad: buatTemaLad(terang), ladAdmin: buatTemaLad(admin) };

  it('terpasang pada tema dasar, admin, dan LAD untuk Select maupun Autocomplete', () => {
    for (const [nama, t] of Object.entries(semua)) {
      for (const gaya of [baris(t), opsi(t)]) {
        assert.equal(gaya['&::after'].visibility, 'hidden', nama);
        assert.equal(gaya['&[aria-selected="true"]::after'].visibility, 'visible', nama);
        assert.equal(gaya['&[aria-selected="true"]'].fontWeight, 600, nama);
        assert.equal(gaya['&:has(.MuiCheckbox-root)::after'].display, 'none', `${nama}: pilih ganda tidak bercentang dua`);
      }
    }
  });

  it('warna bawaan sama dengan acuan', () => {
    for (const t of [terang, admin]) {
      assert.deepEqual(warnaPilihan(t.palette), { latar: MEREK[100], teks: MEREK[800], centang: MEREK[600] });
    }
  });

  it('teks terpilih dan centang terbaca pada tema dasar, warna lain, dan gelap', () => {
    for (const nama of ['dasar', 'gelap', 'oranye']) {
      const { palette } = semua[nama];
      const w = warnaPilihan(palette);
      // Latar tembus pandang ditumpuk di atas kertas sebelum diukur.
      const alfa = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(w.latar);
      const hex = (rgb) => `#${rgb.map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
      const latar = alfa ? tumpukWarna(hex(alfa.slice(1, 4)), palette.background.paper, Number(alfa[4])) : w.latar;
      const teks = w.teks.startsWith('rgb(') ? hex(w.teks.match(/[\d.]+/g).map((n) => Math.round(Number(n)))) : w.teks;
      assert.ok(rasioKontras(teks, latar) >= 4.5, `${nama}: ${teks} di ${latar} = ${rasioKontras(teks, latar).toFixed(2)}`);
      assert.ok(rasioKontras(w.centang, latar) >= 3, `${nama}: centang ${rasioKontras(w.centang, latar).toFixed(2)}`);
    }
  });

  it('keterangan sekunder di baris tersorot terbaca pada semua tema warna, terang dan gelap', () => {
    const hex = (c) => (c.startsWith('#') ? c : `#${c.match(/[\d.]+/g).slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, '0')).join('')}`);
    const diAtas = (warna, dasar) => {
      const a = /^rgba\(\d+, \d+, \d+, ([\d.]+)\)$/.exec(warna);
      return a ? tumpukWarna(hex(warna), dasar, Number(a[1])) : hex(warna);
    };
    const uji = [['admin', admin]];
    for (const nama of ['BLUE_THEME', 'AQUA_THEME', 'PURPLE_THEME', 'GREEN_THEME', 'CYAN_THEME', 'ORANGE_THEME']) {
      uji.push([`${nama} terang`, tema('light', nama)], [`${nama} gelap`, tema('dark', nama)]);
    }
    for (const [nama, t] of uji) {
      const latar = diAtas(baris(t)['&:hover'].backgroundColor, hex(t.palette.background.paper));
      const rasio = rasioKontras(diAtas(t.palette.text.secondary, latar), latar);
      assert.ok(rasio >= 4.5, `${nama}: ${rasio.toFixed(2)}`);
    }
  });

  it('LAD mempertahankan sasaran sentuh dan huruf besarnya', () => {
    assert.equal(baris(semua.lad).minHeight, 44);
    assert.equal(baris(semua.lad).fontSize, '1rem');
    assert.equal(baris(terang).minHeight, 40);
  });

  it('menu aksi tidak tersentuh: semua selektor terikat pada listbox atau option', () => {
    assert.deepEqual(Object.keys(terang.components.MuiMenu.styleOverrides.paper), ['&:has(> [role="listbox"])']);
    assert.deepEqual(Object.keys(terang.components.MuiMenuItem.styleOverrides.root), [BARIS]);
  });
});
