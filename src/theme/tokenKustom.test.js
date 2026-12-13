// Token design system "AbseninAja Guru BK" (`theme.custom` dan `palette.error.strong`). Keduanya hilang pada merge 44fe912
// sementara komponennya tetap membacanya, sehingga Dashboard Guru BK gagal tampil. Penjaganya tiga lapis: isi tema, pemindaian
// pemakaian di `src`, dan render nyata komponen (React DOM dan MUI asli) dengan tema dari `susunTema`.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { rasioKontras } from './kontras.js';

// Berkas tema berakhiran .jsx tetapi tidak berisi JSX; node cukup diberi tahu bahwa isinya modul biasa.
registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('./susunTema.js');

const AKAR_SRC = fileURLToPath(new URL('..', import.meta.url));
const MODE = ['light', 'dark'];
const TEMA = ['BLUE_THEME', 'AQUA_THEME', 'PURPLE_THEME', 'GREEN_THEME', 'CYAN_THEME', 'ORANGE_THEME'];
const tema = (mode, namaTema = 'BLUE_THEME') => susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' });

// Disalin dari `git show 46305f8:src/theme/Theme.jsx` (customTokens) dan DefaultColors.jsx komit yang sama.
const HARAPAN = {
  light: {
    custom: {
      inkMuted: '#7C8FAC',
      track: '#EAEFF4',
      borderStrong: '#DFE5EF',
      onErrorStrong: '#FFFFFF',
      shadowCard: 'rgba(145,158,171,0.30) 0 0 2px 0, rgba(145,158,171,0.12) 0 12px 24px -4px',
      shadowRaised: 'rgba(145,158,171,0.30) 0 0 2px 0, rgba(145,158,171,0.24) 0 16px 32px -4px',
      radiusSm: 6,
      radiusXs: 3,
    },
    errorStrong: '#C63E1E',
  },
  dark: {
    custom: {
      inkMuted: '#8A97AD',
      track: '#333F55',
      borderStrong: '#465670',
      onErrorStrong: '#1B1F3B',
      shadowCard: 'rgba(0,0,0,0.30) 0 0 2px 0, rgba(0,0,0,0.24) 0 12px 24px -4px',
      shadowRaised: 'rgba(0,0,0,0.36) 0 0 2px 0, rgba(0,0,0,0.36) 0 16px 32px -4px',
      radiusSm: 6,
      radiusXs: 3,
    },
    errorStrong: '#FF8F78',
  },
};

describe('susunTema memuat token kustom', () => {
  for (const mode of MODE) {
    it(`${mode}: delapan kunci custom dan error.strong, sama untuk semua tema warna`, () => {
      for (const namaTema of [...TEMA, undefined, 'TIDAK_ADA']) {
        const t = tema(mode, namaTema);
        assert.deepEqual(t.custom, HARAPAN[mode].custom, String(namaTema));
        assert.equal(t.palette.error.strong, HARAPAN[mode].errorStrong, String(namaTema));
      }
      Object.entries(tema(mode).custom).forEach(([kunci, nilai]) => {
        assert.equal(typeof nilai, kunci.startsWith('radius') ? 'number' : 'string', kunci);
      });
    });

    it(`${mode}: teks di atas isian darurat terbaca (>= 4,5:1)`, () => {
      const t = tema(mode);
      assert.ok(rasioKontras(t.custom.onErrorStrong, t.palette.error.strong) >= 4.5);
    });
  }

  it('token tidak dibagi antar pembangunan tema (mengubah satu tidak mengubah yang lain)', () => {
    const a = tema('light');
    a.custom.track = '#000000';
    assert.equal(tema('light').custom.track, HARAPAN.light.custom.track);
  });
});

describe('setiap token yang dipakai src ada di tema', () => {
  const sumber = readdirSync(AKAR_SRC, { recursive: true })
    .filter((n) => /\.jsx?$/.test(n) && !/\.test\.js$/.test(n))
    .map((n) => [n, readFileSync(join(AKAR_SRC, n), 'utf8')]);
  const pakai = (pola, ambil) => sumber.flatMap(([berkas, isi]) => [...isi.matchAll(pola)].map((c) => ({ berkas, jalur: ambil(c) })));
  const tidakAda = (daftar) => daftar.filter(({ jalur }) => MODE.some(
    (mode) => jalur.split('.').reduce((o, k) => o?.[k], tema(mode)) === undefined,
  ));

  it('theme.custom.<kunci>', () => {
    const daftar = pakai(/\.custom\??\.([A-Za-z_]\w*)/g, (c) => `custom.${c[1]}`);
    assert.ok(new Set(daftar.map((d) => d.jalur)).size >= 8, 'pemindaian menemukan pemakaian token');
    assert.deepEqual(tidakAda(daftar), []);
  });

  it('custom tidak dibaca dengan cara yang tidak bisa dipindai (kurung siku atau pembongkaran)', () => {
    assert.deepEqual(pakai(/\.custom\??\.?\[|\{[^{}]*\bcustom\b[^{}]*\}\s*=\s*(?:theme|useTheme\(\))/g, (c) => c[0]), []);
  });

  it('theme.palette.<warna>.<varian>', () => {
    const daftar = pakai(/\btheme\??\.palette\??\.([a-z]+)\??\.([A-Za-z]\w*)/g, (c) => `palette.${c[1]}.${c[2]}`);
    assert.ok(daftar.length > 20, `pemindaian menemukan pemakaian palet (${daftar.length})`);
    assert.deepEqual(tidakAda(daftar), []);
  });
});

// Komponen Guru BK yang membaca token, dirender dengan MUI asli di luar dan di dalam panggung kaca.
const ENTRI = `
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from '@mui/material/styles';
import { IconInbox } from '@tabler/icons-react';
import { GlassContext } from 'src/components/glass/glassContext';
import KartuBk from 'src/components/dashboard-guru-bk/KartuBk';
import KpiTile from 'src/components/dashboard-guru-bk/KpiTile';
import StatusChipBk from 'src/components/dashboard-guru-bk/StatusChipBk';
import MeterBk from 'src/components/dashboard-guru-bk/MeterBk';
import BarisDaftar from 'src/components/dashboard-guru-bk/BarisDaftar';
import KeadaanKosong from 'src/components/dashboard-guru-bk/KeadaanKosong';
import KotakIkon from 'src/components/dashboard-guru-bk/KotakIkon';
import PemilihBagianDashboard from 'src/components/dashboard-guru-bk/PemilihBagianDashboard';
import PemilihLingkup from 'src/components/pemetaan-siswa/PemilihLingkup';

const BAGIAN = [{ kode: 'a', label: 'Pengaduan', pendek: 'Aduan', keterangan: 'Ket', icon: IconInbox },
  { kode: 'b', label: 'Jadwal', pendek: 'Jadwal', keterangan: 'Ket', icon: IconInbox }];
export const KASUS = {
  KartuBk: () => <KartuBk title="Kartu" subtitle="Sub" actionLabel="Buka" onAction={() => {}}>isi</KartuBk>,
  KpiTile: () => <KpiTile icon={IconInbox} label="Label" nilai={3} onClick={() => {}} />,
  StatusChipBk: () => (
    <>
      <StatusChipBk kind="urgensi" value="normal" label="Normal" />
      <StatusChipBk kind="urgensi" value="darurat" label="Darurat" />
      <StatusChipBk kind="jadwal" value="dibatalkan" label="Dibatalkan" />
    </>
  ),
  MeterBk: () => <MeterBk value={40} label="Meter" />,
  BarisDaftar: () => <BarisDaftar primary="Baris" onClick={() => {}} />,
  KeadaanKosong: () => <KeadaanKosong icon={IconInbox} title="Kosong">Belum ada data</KeadaanKosong>,
  KeadaanKosongPositif: () => <KeadaanKosong positif icon={IconInbox} title="Beres">Tidak ada yang tertunda</KeadaanKosong>,
  KotakIkon: () => <KotakIkon icon={IconInbox} />,
  PemilihBagianDashboard: () => <PemilihBagianDashboard bagianList={BAGIAN} value="b" onChange={() => {}} penanda={{ a: 2 }} />,
  PemilihLingkup: () => <PemilihLingkup value="saya" onChange={() => {}} />,
};
export const render = (nama, tema, kaca) => {
  const Kasus = KASUS[nama];
  return renderToStaticMarkup(
    <ThemeProvider theme={tema}><GlassContext.Provider value={kaca}><Kasus /></GlassContext.Provider></ThemeProvider>,
  );
};
`;

describe('render nyata komponen Guru BK', () => {
  let m;
  before(async () => {
    const folder = mkdtempSync(join(tmpdir(), 'uji-token-'));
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

  for (const mode of MODE) {
    for (const kaca of [false, true]) {
      it(`${mode}${kaca ? ', panggung kaca' : ''}: semua komponen dirender tanpa melempar`, () => {
        Object.keys(m.KASUS).forEach((nama) => {
          assert.ok(m.render(nama, tema(mode), kaca).length > 0, nama);
        });
      });
    }

    it(`${mode}: nilai token sampai ke CSS yang dirender`, () => {
      const t = tema(mode);
      const css = (nama) => m.render(nama, t, false).replace(/\s+/g, '').toLowerCase();
      const harus = (nama, nilai) => assert.ok(css(nama).includes(String(nilai).replace(/\s+/g, '').toLowerCase()), `${nama}: ${nilai}`);
      harus('PemilihLingkup', `1px solid ${t.custom.borderStrong}`);
      harus('StatusChipBk', t.custom.borderStrong);
      harus('MeterBk', t.custom.track);
      harus('BarisDaftar', t.custom.inkMuted);
      harus('KeadaanKosong', t.custom.inkMuted);
      harus('KartuBk', t.custom.shadowCard);
      harus('PemilihBagianDashboard', t.palette.error.strong);
      harus('PemilihBagianDashboard', t.custom.onErrorStrong);
    });
  }
});
