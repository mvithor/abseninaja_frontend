// Tes gerbang rilis halaman landing (lib/gerbang.js, routes.jsx, data/nav.js).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const evaluasiGerbang = (env) => {
  const sumber = baca('./gerbang.js')
    .replace(/export\s+const\s+/g, 'const ')
    .replace(/import\.meta\.env/g, '__env__');
  const hasil = new Function(
    '__env__',
    `${sumber}\nreturn { LAD_DIRILIS, BUKTI_DIRILIS, PERUSAHAAN_DIRILIS, ALAT_DIRILIS, PROMO_DIRILIS };`,
  )(env);
  return hasil;
};

describe('gerbang rilis landing (lib/gerbang.js)', () => {
  it('gerbang.js tidak mengimpor modul lain agar chunk entry tetap kecil', () => {
    const sumber = baca('./gerbang.js');
    assert.doesNotMatch(sumber, /^\s*import\s+/m);
  });

  it('PROMO_DIRILIS mati di produksi tanpa bendera, menyala di DEV atau saat VITE_LANDING_PROMO_AKTIF === "true"', () => {
    assert.equal(evaluasiGerbang({ DEV: false }).PROMO_DIRILIS, false);
    assert.equal(evaluasiGerbang({ DEV: false, VITE_LANDING_PROMO_AKTIF: 'false' }).PROMO_DIRILIS, false);
    assert.equal(evaluasiGerbang({ DEV: false, VITE_LANDING_PROMO_AKTIF: '1' }).PROMO_DIRILIS, false);
    assert.equal(evaluasiGerbang({ DEV: false, VITE_LANDING_PROMO_AKTIF: 'true' }).PROMO_DIRILIS, true);
    assert.equal(evaluasiGerbang({ DEV: true }).PROMO_DIRILIS, true);
    assert.equal(evaluasiGerbang({ DEV: true, VITE_LANDING_PROMO_AKTIF: 'false' }).PROMO_DIRILIS, true);
  });

  it('routes.jsx mendaftarkan /produk/promo hanya di dalam if (PROMO_DIRILIS)', () => {
    const routes = baca('../routes.jsx');
    assert.match(routes, /if\s*\(\s*PROMO_DIRILIS\s*\)\s*\{[\s\S]*?import\(['"]\.\/pages\/Promo['"]\)[\s\S]*?path:\s*['"]\/produk\/promo['"][\s\S]*?\}/);
    // Pastikan tidak ada pendaftaran ganda di luar blok gerbang
    assert.equal((routes.match(/['"]\/produk\/promo['"]/g) || []).length, 1);
    assert.equal((routes.match(/pages\/Promo/g) || []).length, 1);
  });

  it('REGISTRI_RUTE.promo.tersedia mengikuti PROMO_DIRILIS', () => {
    const nav = baca('../data/nav.js');
    assert.match(nav, /promo:\s*\{\s*to:\s*['"]\/produk\/promo['"],\s*tersedia:\s*PROMO_DIRILIS\s*\}/);
  });

  it('penanda dummy masih ada di data/promo.js selama promo masih contoh', () => {
    const promo = baca('../data/promo.js');
    assert.match(promo, /DUMMY wajib diganti sebelum main/);
  });
});
