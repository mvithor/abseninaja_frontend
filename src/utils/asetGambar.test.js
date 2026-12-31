// Penjaga isi berkas gambar. Peramban menentukan cara membaca gambar dari tipe isi yang
// dikirim server, dan server menentukannya dari ekstensi. PNG yang dinamai `.svg` disajikan
// sebagai `image/svg+xml` lalu tidak tampil sama sekali (kasus light-logo, 28 Nov 2026).
// Jalankan: node --test src/utils/asetGambar.test.js
import { Buffer } from 'node:buffer';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('..', import.meta.url));
const ASET = join(SRC, 'assets');

const diawali = (isi, byte, mulai = 0) => byte.every((b, i) => isi[mulai + i] === b);
const ascii = (teks) => [...teks].map((c) => c.charCodeAt(0));

// SVG = dokumen XML yang elemen akarnya <svg>. BOM, deklarasi XML, komentar, dan DOCTYPE
// boleh mendahuluinya (BOM termasuk `\s`).
function adalahSvg(isi) {
  let teks = isi.toString('utf8');
  const PEMBUKA = /^\s*(<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<!DOCTYPE[^>]*>)/i;
  while (PEMBUKA.test(teks)) teks = teks.replace(PEMBUKA, '');
  return /^\s*<svg[\s/>]/.test(teks);
}

const PEMERIKSA = {
  '.svg': adalahSvg,
  '.png': (isi) => diawali(isi, [0x89, ...ascii('PNG'), 0x0d, 0x0a, 0x1a, 0x0a]),
  '.jpg': (isi) => diawali(isi, [0xff, 0xd8, 0xff]),
  '.jpeg': (isi) => diawali(isi, [0xff, 0xd8, 0xff]),
  '.gif': (isi) => diawali(isi, ascii('GIF87a')) || diawali(isi, ascii('GIF89a')),
  '.webp': (isi) => diawali(isi, ascii('RIFF')) && diawali(isi, ascii('WEBP'), 8),
  '.avif': (isi) => diawali(isi, ascii('ftypavif'), 4) || diawali(isi, ascii('ftypavis'), 4),
  '.ico': (isi) => diawali(isi, [0x00, 0x00, 0x01, 0x00]),
};

const semuaBerkas = (folder) =>
  readdirSync(folder, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? semuaBerkas(join(folder, e.name)) : [join(folder, e.name)],
  );

// Jalur gambar di dalam src/assets yang dirujuk kode: `import x from '...'`, `import('...')`,
// `new URL('...', import.meta.url)`, dan `url(...)` pada gaya. Akhiran kueri Vite (?react, ?url)
// dibuang. Berkas uji tidak ikut dipindai.
function gambarDiimpor() {
  const kode = semuaBerkas(SRC).filter((f) => /\.(jsx?|tsx?|s?css)$/.test(f) && !/\.test\.[jt]sx?$/.test(f));
  const POLA = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bnew URL\(\s*|\burl\(\s*)['"]?([^'"()\s]+\.(?:svg|png|jpe?g|gif|webp|avif|ico))(?:\?[\w=&-]*)?['"]?/gi;
  const hasil = new Map();
  kode.forEach((berkas) => {
    for (const [, jalur] of readFileSync(berkas, 'utf8').matchAll(POLA)) {
      let target = null;
      if (/^\/?src\//.test(jalur)) target = join(SRC, jalur.replace(/^\/?src\//, ''));
      else if (jalur.startsWith('.')) target = resolve(dirname(berkas), jalur);
      if (target && target.startsWith(ASET)) hasil.set(target, relative(SRC, berkas));
    }
  });
  return hasil;
}

const nama = (f) => relative(SRC, f);
const cocok = (f) => PEMERIKSA[extname(f).toLowerCase()](readFileSync(f));

describe('pemeriksa isi gambar', () => {
  it('PNG bernama .svg dikenali bukan SVG; SVG dengan pembuka XML diterima', () => {
    assert.equal(adalahSvg(Buffer.from([0xef, 0xbb, 0xbf, 0x3c, 0x73, 0x76, 0x67, 0x3e])), true);
    assert.equal(adalahSvg(Buffer.from([0x89, 0x50, 0x4e, 0x47])), false);
    assert.equal(adalahSvg(Buffer.from('<?xml version="1.0"?>\n<!-- logo -->\n<svg xmlns="x"></svg>')), true);
    assert.equal(adalahSvg(Buffer.from('<html><svg></svg></html>')), false);
  });
});

describe('isi berkas gambar di src/assets sesuai ekstensinya', () => {
  const diimpor = gambarDiimpor();

  it('pemindai menemukan impor gambar, dan tiap berkas yang diimpor ada', () => {
    assert.ok(diimpor.has(join(ASET, 'images/logos/dark-logo.svg')), 'logo sidebar harus terpindai');
    assert.ok(diimpor.has(join(ASET, 'images/svgs/user.svg')), 'impor ?react harus terpindai');
    const hilang = [...diimpor].filter(([f]) => !existsSync(f)).map(([f, dari]) => `${nama(f)} (dari ${dari})`);
    assert.deepEqual(hilang, []);
  });

  it('setiap .svg yang diimpor kode benar-benar SVG', () => {
    const salah = [...diimpor.keys()].filter((f) => extname(f).toLowerCase() === '.svg' && existsSync(f) && !cocok(f));
    assert.deepEqual(salah.map(nama), []);
  });

  it('setiap berkas gambar, diimpor atau tidak, cocok dengan ekstensinya', () => {
    const gambar = semuaBerkas(ASET).filter((f) => extname(f).toLowerCase() in PEMERIKSA);
    assert.ok(gambar.length > 20);
    assert.deepEqual(gambar.filter((f) => !cocok(f)).map(nama), []);
  });
});
