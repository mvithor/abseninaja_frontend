// Penjaga pelepasan lapisan kaca: latar gradasi, permukaan tembus pandang, bayangan, dan konteks kaca tidak boleh
// kembali, baik di folder glass maupun dipasang langsung di halaman, pada mode terang maupun gelap.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// Berkas tema berakhiran .jsx tetapi tidak berisi JSX.
registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('../../theme/susunTema.js');

const AKAR_SRC = fileURLToPath(new URL('../..', import.meta.url));
const MODE = ['light', 'dark'];
const tema = (mode) => susunTema({ mode, namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' });

const ENTRI = `
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { IconInbox } from '@tabler/icons-react';
import PanggungGlass from 'src/components/glass/PanggungGlass';
import PanggungRute from 'src/components/glass/PanggungRute';
import KartuDasbor, { TombolPil } from 'src/components/glass/KartuDasbor';
import GaugeRuas, { StatKaki } from 'src/components/glass/GaugeRuas';
import GrafikKolom from 'src/components/glass/GrafikKolom';
import { useGlass } from 'src/components/glass/glassContext';
export * from 'src/components/glass/glassGaya';
export * from 'src/components/glass/gayaDasbor';

const Intip = () => <i>kaca={String(useGlass())}</i>;
const KASUS = {
  panggung: () => <PanggungGlass><Intip /></PanggungGlass>,
  panggungPenuh: () => <PanggungGlass penuh><Intip /></PanggungGlass>,
  rute: () => <MemoryRouter><PanggungRute /></MemoryRouter>,
  kartu: () => <KartuDasbor title="Judul" panahLabel="Buka" onPanah={() => {}}>isi</KartuDasbor>,
  tombolPil: () => <TombolPil>Lanjut</TombolPil>,
  gauge: () => <><GaugeRuas persen={60} keterangan="Lengkap" /><StatKaki items={[{ label: 'A', nilai: 1 }]} /></>,
  grafik: () => <GrafikKolom kolom={[{ kode: 'a', label: 'A', ikon: IconInbox, segmen: [{ nilai: 3, peran: 'utama' }] }]} />,
};
export const render = (nama, tema) => {
  const Kasus = KASUS[nama];
  return renderToStaticMarkup(<ThemeProvider theme={tema}><Kasus /></ThemeProvider>);
};
`;

/** Seluruh deklarasi CSS yang ikut dirender, sebagai pasangan [properti, nilai]. */
const deklarasi = (html) => [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
  .flatMap(([, css]) => [...css.matchAll(/\{([^{}]*)\}/g)])
  .flatMap(([, isi]) => isi.split(';').filter(Boolean).map((d) => {
    const i = d.indexOf(':');
    return [d.slice(0, i).trim(), d.slice(i + 1).trim()];
  }));

describe('lapisan kaca tetap dilepas: hasil render', () => {
  let m;
  before(async () => {
    const folder = mkdtempSync(join(tmpdir(), 'uji-kaca-'));
    try {
      const keluar = join(folder, 'bundel.cjs');
      await build({
        stdin: { contents: ENTRI, resolveDir: AKAR_SRC, loader: 'jsx' },
        outfile: keluar,
        bundle: true,
        format: 'cjs',
        platform: 'node',
        jsx: 'automatic',
        logLevel: 'silent',
        alias: { src: AKAR_SRC.replace(/\/$/, '') },
        define: { 'import.meta.env': JSON.stringify({ DEV: false }) },
      });
      m = createRequire(import.meta.url)(keluar);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('PanggungGlass tidak menyediakan konteks kaca', () => {
    for (const nama of ['panggung', 'panggungPenuh']) assert.match(m.render(nama, tema('light')), /kaca=(<!-- -->)?false/);
  });

  for (const mode of MODE) {
    it(`${mode}: PanggungGlass dan PanggungRute polos (tanpa latar gradasi, sudut, atau bantalan kaca)`, () => {
      const t = tema(mode);
      // Daftar tertutup: properti baru apa pun di pembungkus menggagalkan uji.
      const boleh = {
        panggung: {},
        panggungPenuh: { 'min-height': '100dvh', 'background-color': t.palette.background.default, 'border-radius': '0' },
        rute: { 'padding-bottom': '40px' },
      };
      for (const [nama, harapan] of Object.entries(boleh)) {
        const nyata = Object.fromEntries(deklarasi(m.render(nama, t)).map(([p, v]) => [p, v === '0px' ? '0' : v]));
        assert.deepEqual(nyata, harapan, nama);
      }
    });

    it(`${mode}: komponen folder glass tanpa gradasi, blur, atau bayangan`, () => {
      for (const nama of ['kartu', 'tombolPil', 'gauge', 'grafik']) {
        const semua = deklarasi(m.render(nama, tema(mode)));
        assert.ok(semua.length > 0, `${nama}: CSS terbaca`);
        const salah = semua.filter(([p, v]) => /backdrop-filter/.test(p)
          || /gradient\(/.test(v)
          || ((p === 'box-shadow' || p === '--Paper-shadow') && !/^(none|var\(--Paper-shadow\))$/.test(v)));
        assert.deepEqual(salah, [], nama);
      }
    });

    it(`${mode}: fungsi gaya menghasilkan permukaan solid dari palet`, () => {
      const t = tema(mode);
      const { background: { paper }, divider, action: { hover } } = t.palette;
      const kartu = { backgroundColor: paper, backgroundImage: 'none', border: `1px solid ${divider}`, boxShadow: 'none' };
      for (const nama of ['permukaanGlass', 'permukaanKacaRingan', 'permukaanDasborRingan']) {
        assert.deepEqual(m[nama](t), kartu, nama);
      }
      assert.deepEqual(m.permukaanGlassPil(t), { ...kartu, borderRadius: '999px' });
      assert.deepEqual(m.permukaanWidget(t, true), { borderRadius: '12px', ...kartu });
      assert.equal(m.sorotKaca(t), hover);
      assert.equal(m.isiKacaRingan(t), paper);
      const ubin = m.ubinIkon(t, '#5E5CE6');
      assert.equal(ubin.bgcolor, paper);
      assert.equal(ubin.boxShadow, undefined);
      assert.equal(m.RADIUS_KACA, '12px');
      assert.equal(m.RADIUS_DASBOR, '12px');
    });
  }
});

describe('lapisan kaca tetap dilepas: sumber', () => {
  const sumber = readdirSync(AKAR_SRC, { recursive: true })
    .map((n) => n.replaceAll('\\', '/'))
    .filter((n) => /\.jsx?$/.test(n) && !/\.test\.js$/.test(n))
    .map((n) => [n, readFileSync(join(AKAR_SRC, n), 'utf8')]);

  // Di luar cakupan pelepasan: login, landing, serta layout dan tema yang punya pemilik lain.
  const LUAR_CAKUPAN = /^(views\/authentication|views\/landing|layouts\/full|theme|mocks)\//;

  it('tanpa backdrop-filter, radial-gradient, atau penyedia konteks kaca di halaman mana pun', () => {
    assert.ok(sumber.length > 300, 'pemindaian menemukan sumber');
    const temuan = sumber
      .filter(([n]) => !LUAR_CAKUPAN.test(n))
      .filter(([, isi]) => /backdrop-?filter\s*:|GlassContext\.Provider|<GlassContext\b/i.test(isi))
      .map(([n]) => n);
    assert.deepEqual(temuan, []);
  });

  it('gradasi di folder portal hanya yang sudah dikenal (tombol, navigasi wali, isian data)', () => {
    const DIPINDAI = /^(components\/(glass|dashboard|shared|pemetaan-siswa|jurnal-bk)|views\/(dashboard|apps\/(wali|guru-bk|admin-sekolah))|apps\/(wali|guru-bk|admin-sekolah|pengumuman)|layouts\/wali|routes)/;
    const nyata = Object.fromEntries(sumber
      .filter(([n]) => DIPINDAI.test(n))
      .map(([n, isi]) => [n, (isi.match(/gradient\(/g) || []).length])
      .filter(([, jumlah]) => jumlah > 0));
    assert.deepEqual(nyata, {
      'apps/wali/beranda/KartuProgres.jsx': 2, // isian bergaris batang progres
      'apps/wali/pantau/komponen.jsx': 1, // tab aktif
      'components/dashboard-guru-bk/MeterBk.jsx': 1, // isian meter
      'components/glass/gayaDasbor.js': 4, // isian bergaris batang data
      'layouts/wali/LayoutWali.jsx': 2, // pil navigasi
      'views/apps/wali/AjukanIzinWali.jsx': 1, // tombol kirim
      'views/apps/wali/IzinWali.jsx': 1, // tombol ajukan
    });
  });
});
