// Penjaga public/sitemap.xml, robots.txt, dan tag pratinjau tautan di index.html.
// Rute dibaca dari routes.jsx sungguhan lewat Vite SSR dengan bendera produksi.
// Berkas .env tidak dibaca (envDir: false) dan tidak ada port yang dibuka.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

// Bendera VITE_LANDING_*_AKTIF yang menyala pada build produksi. Bawaan: tidak ada.
// Saat menyalakan bendera, tambahkan namanya di sini (mis. 'PROMO') dan alamatnya di sitemap.
const BENDERA_DI_PRODUKSI = [];

const ASAL = 'https://abseninaja.com';
const AKAR = fileURLToPath(new URL('../../../../', import.meta.url));
const baca = (rel) => readFileSync(join(AKAR, rel), 'utf8');

const sitemap = baca('public/sitemap.xml');
const alamatSitemap = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1]);

let vite;
let ruteLanding;
let registri;
let beranda;

before(async () => {
  const bendera = ['LAD', 'BUKTI', 'PERUSAHAAN', 'ALAT', 'PROMO'];
  vite = await createServer({
    root: AKAR,
    configFile: false,
    envDir: false,
    cacheDir: join(tmpdir(), `vite-uji-sitemap-${process.pid}`),
    appType: 'custom',
    logLevel: 'silent',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    esbuild: { jsx: 'automatic' },
    ssr: { resolve: { externalConditions: ['node', 'module-sync'] } },
    resolve: { alias: { src: join(AKAR, 'src') } },
    define: {
      'import.meta.env.DEV': 'false',
      ...Object.fromEntries(
        bendera.map((b) => [
          `import.meta.env.VITE_LANDING_${b}_AKTIF`,
          JSON.stringify(String(BENDERA_DI_PRODUKSI.includes(b))),
        ]),
      ),
    },
  });
  const modul = (jalur) => vite.ssrLoadModule(`/src/views/landing/${jalur}`);
  const { landingRoutes } = await modul('routes.jsx');
  ruteLanding = landingRoutes.flatMap((r) => r.children.map((a) => a.path));
  registri = (await modul('data/nav.js')).REGISTRI_RUTE;
  beranda = (await modul('data/beranda.js')).META;
});

after(() => vite?.close());

describe('public/sitemap.xml', () => {
  it('sama persis dengan rute landing produksi ditambah /privacy-policy', () => {
    // /blog/:slug adalah pola, bukan alamat: artikel didaftarkan sendiri saat Blog dirilis.
    const harapan = [...ruteLanding.filter((p) => !p.includes(':')), '/privacy-policy'].map((p) => ASAL + p);
    assert.deepEqual([...alamatSitemap].sort(), harapan.sort());
    assert.match(baca('src/routes/Router.jsx'), /path:\s*'\/privacy-policy'/);
  });

  it('memuat setiap halaman tersedia di REGISTRI_RUTE kecuali login', () => {
    const tersedia = Object.values(registri)
      .filter((r) => r.tersedia && r.to !== '/login')
      .map((r) => ASAL + r.to);
    assert.deepEqual([...alamatSitemap].sort(), tersedia.sort());
  });

  it('XML sitemap tanpa lastmod, tanpa alamat kembar, tanpa halaman tertutup', () => {
    assert.ok(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">[\s\S]*<\/urlset>\s*$/);
    assert.doesNotMatch(sitemap, /lastmod/);
    assert.equal(new Set(alamatSitemap).size, alamatSitemap.length);
    assert.doesNotMatch(alamatSitemap.join('\n'), /\/(login|dashboard|verifikasi|aktivasi|auth|landing-dev)/);
  });

  it('robots.txt mengizinkan semua dan menunjuk sitemap', () => {
    const robots = baca('public/robots.txt');
    assert.match(robots, /^User-agent: \*$/m);
    assert.match(robots, /^Disallow:[ \t]*$/m);
    assert.doesNotMatch(robots, /^Disallow:[ \t]*\S/m);
    assert.match(robots, /^Sitemap: https:\/\/abseninaja\.com\/sitemap\.xml$/m);
  });
});

describe('index.html: judul bawaan dan pratinjau tautan', () => {
  const html = baca('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const tagMeta = (kunci) => html.match(new RegExp(`<meta (?:name|property)="${kunci}"[^>]*>`, 'g')) ?? [];
  const isi = (kunci) => {
    const tag = tagMeta(kunci);
    assert.equal(tag.length, 1, `satu tag ${kunci}`);
    return tag[0].match(/content="([^"]*)"/)[1].replace(/&amp;/g, '&');
  };

  // Deskripsi mengikuti keputusan pemilik 28 Nov 2026 (isinya dijaga fiturData.test.js), bukan META Beranda.
  it('judul sama dengan META Beranda, deskripsi pratinjau sama dengan deskripsi bawaan', () => {
    assert.equal(html.match(/<title>([^<]*)<\/title>/)[1].replace(/&amp;/g, '&'), beranda.title);
    assert.equal(isi('og:title'), beranda.title);
    assert.equal(isi('og:description'), isi('description'));
  });

  it('hanya deskripsi yang dikelola helmet, tag pratinjau tidak', () => {
    assert.match(tagMeta('description')[0], /data-react-helmet="true"/);
    for (const tag of html.match(/<meta (?:property="og:|name="twitter:)[^>]*>/g)) {
      assert.doesNotMatch(tag, /data-react-helmet/);
    }
  });

  it('tag pratinjau lengkap, tanpa canonical dan og:url', () => {
    assert.equal(isi('og:type'), 'website');
    assert.equal(isi('og:site_name'), 'Abseninaja');
    assert.equal(isi('og:locale'), 'id_ID');
    assert.equal(isi('og:image'), `${ASAL}/og-abseninaja.png`);
    assert.ok(isi('og:image:alt').length > 0);
    assert.equal(isi('twitter:card'), 'summary_large_image');
    assert.doesNotMatch(html, /rel="canonical"|og:url/);
  });

  it('gambar pratinjau PNG berukuran sesuai tag dan di bawah 300 KB', () => {
    const png = readFileSync(join(AKAR, 'public/og-abseninaja.png'));
    assert.equal(png.subarray(1, 4).toString(), 'PNG');
    assert.equal(png.readUInt32BE(16), Number(isi('og:image:width')));
    assert.equal(png.readUInt32BE(20), Number(isi('og:image:height')));
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    assert.ok(png.length < 300 * 1024, `ukuran ${png.length} byte`);
  });
});

describe('judul dan deskripsi halaman di sitemap', () => {
  const BERKAS_META = {
    '/': 'beranda',
    '/produk/fitur': 'fitur',
    '/produk/untuk-sekolah': 'untukSekolah',
    '/produk/pendampingan': 'pendampingan',
    '/produk/paket': 'paket',
    '/jadwalkan-demo': 'jadwalkanDemo',
    '/akun-guru-mandiri': 'guruMandiri',
  };

  it('terisi dan tidak kembar', async () => {
    const router = baca('src/routes/Router.jsx');
    const judulPrivasi = router.match(/<title>(Kebijakan Privasi[^<]*)<\/title>/)[1];
    const deskripsiPrivasi = router.match(/name="description"\s+content="([^"]+)"/)[1];
    const semua = [{ title: judulPrivasi, description: deskripsiPrivasi }];
    for (const alamat of alamatSitemap) {
      const jalur = alamat.slice(ASAL.length);
      if (jalur === '/privacy-policy') continue;
      assert.ok(BERKAS_META[jalur], `daftarkan berkas META untuk ${jalur} di uji ini`);
      semua.push((await vite.ssrLoadModule(`/src/views/landing/data/${BERKAS_META[jalur]}.js`)).META);
    }
    for (const kunci of ['title', 'description']) {
      const nilai = semua.map((m) => m[kunci]);
      assert.ok(nilai.every((n) => n?.trim()), `${kunci} terisi`);
      assert.equal(new Set(nilai).size, nilai.length, `${kunci} tidak kembar`);
    }
  });
});
