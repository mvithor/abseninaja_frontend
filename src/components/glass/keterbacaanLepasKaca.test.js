// Keterbacaan sesudah lapisan kaca dilepas: warna yang sampai ke CSS diukur kontrasnya di atas permukaan solid,
// untuk semua tema warna pada mode terang dan gelap.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { rasioKontras } from '../../theme/kontras.js';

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
const TEMA = ['BLUE_THEME', 'AQUA_THEME', 'PURPLE_THEME', 'GREEN_THEME', 'CYAN_THEME', 'ORANGE_THEME'];
const SEMUA = ['light', 'dark'].flatMap((mode) => TEMA.map((namaTema) => ({
  mode, nama: `${mode} ${namaTema}`, t: susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' }),
})));

// Data dan hook halaman diganti isian tetap; komponen, MUI, dan temanya asli.
const TIRUAN = {
  'wali-mobile/sesiMobile$': "export const useSesiMobile = () => ({ status: 'aktif', timeZone: 'Asia/Jakarta' });",
  'wali-mobile/useMobileWali$': `
    const tugas = { judul: 'Tugas', status_pengumpulan: 'belum', offering: {}, lampiran_guru: [{ id: 1, type: 'FILE', file_url: 'https://contoh.invalid/a.pdf', file_name: 'a.pdf' }] };
    export const useTugasDetail = () => ({ data: { data: tugas }, isPending: false, isError: false });`,
  'wali-mobile/apiMobile$': 'export const masukMobile = async () => {};',
  'hooks/useLogout$': 'export default () => () => {};',
  'container/PageContainer$': 'export default ({ children }) => children;',
  '^react-redux$': "export const useSelector = (f) => f({ user: { name: 'Wali' }, customizer: {} }); export const useDispatch = () => () => {};",
};

const ENTRI = `
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from '@mui/material/styles';
import { MemoryRouter } from 'react-router-dom';
import { IconInbox } from '@tabler/icons-react';
import PerluTindakanCard from 'src/components/dashboard-guru-sekolah/PerluTindakanCard';
import PemilihBagianDashboard from 'src/components/dashboard-guru-bk/PemilihBagianDashboard';
import PertanyaanBlok from 'src/apps/wali/masukan/PertanyaanBlok';
import LainnyaWali from 'src/views/apps/wali/LainnyaWali';
import TugasDetailWali from 'src/views/apps/wali/TugasDetailWali';
export { ubinIkon, UNGU_TUA, ORANYE_TUA } from 'src/components/glass/gayaDasbor';
export { AKSEN_DIMENSI } from 'src/components/pemetaan-siswa/pemetaanConfig';
export { STATUS_PERANGKAT } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { STATUS_PERANGKAT } from 'src/components/perangkat-ajar/perangkatAjarConfig';

const item = (id, status) => ({ penugasan: { id }, dokumen: { status, jenis: { kode: 'rpp', label: 'RPP' } } });
export const BAGIAN = [{ kode: 'a', label: 'Pengaduan', pendek: 'Aduan', keterangan: 'Keterangan aduan', icon: IconInbox },
  { kode: 'b', label: 'Jadwal', pendek: 'Jadwal', keterangan: 'Keterangan jadwal', icon: IconInbox }];
const KASUS = {
  unggah: () => <PerluTindakanCard items={[item(1, 'belum')]} timezone="Asia/Jakarta" onUnggah={() => {}} />,
  unggahUlang: () => <PerluTindakanCard items={[item(1, STATUS_PERANGKAT.PERLU_REVISI)]} timezone="Asia/Jakarta" onUnggah={() => {}} />,
  pertanyaan: () => <PertanyaanBlok nomor={7} judul="Judul" />,
  lainnya: () => <LainnyaWali />,
  tugas: () => <TugasDetailWali />,
  pemilih: () => <PemilihBagianDashboard bagianList={BAGIAN} value="a" onChange={() => {}} />,
};
export const render = (nama, tema) => {
  const Kasus = KASUS[nama];
  return renderToStaticMarkup(<ThemeProvider theme={tema}><MemoryRouter><Kasus /></MemoryRouter></ThemeProvider>);
};
`;

const tiru = {
  name: 'tiruan',
  setup(b) {
    Object.entries(TIRUAN).forEach(([pola, isi]) => {
      b.onResolve({ filter: new RegExp(pola) }, () => ({ path: pola, namespace: 'tiruan' }));
      b.onLoad({ filter: /.*/, namespace: 'tiruan' }, (a) => (a.path === pola ? { contents: isi, loader: 'js' } : undefined));
    });
  },
};

const hex = (warna) => {
  const rgb = /^rgb\((\d+), ?(\d+), ?(\d+)\)$/.exec(warna);
  if (rgb) return `#${rgb.slice(1).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
  const panjang = warna.replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3');
  assert.match(panjang, /^#[0-9a-f]{6}$/i, `warna pekat: ${warna}`);
  return panjang;
};
const kontras = (depan, latar) => rasioKontras(hex(depan), hex(latar));

/** Gaya gabungan elemen `tag` terluar yang memuat `teks` (`daun`: elemen tanpa anak), biasa atau hover. */
function gaya(html, tag, teks, { hover = false, daun = false } = {}) {
  const badan = html.replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
  const elemen = [...badan.matchAll(new RegExp(`<${tag}\\b([^>]*)>(${daun ? '[^<]*' : '[\\s\\S]*?'})</${tag}>`, 'g'))]
    .find(([, , isi]) => isi.replace(/<[^>]*>/g, '').includes(teks));
  assert.ok(elemen, `elemen <${tag}> "${teks}" dirender`);
  const kelas = /class="[^"]*?\b(css-[\w-]+)/.exec(elemen[1])[1];
  const aturan = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .flatMap(([, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]);
  const ambil = (pilihan) => aturan.filter(([, s]) => s.trim() === pilihan).flatMap(([, , isi]) => isi.split(';').filter(Boolean))
    .map((d) => [d.slice(0, d.indexOf(':')).trim(), d.slice(d.indexOf(':') + 1).trim()]);
  return Object.fromEntries([...ambil(`.${kelas}`), ...(hover ? ambil(`.${kelas}:hover`) : [])]);
}

describe('keterbacaan sesudah lapisan kaca dilepas', () => {
  let m;
  before(async () => {
    const folder = mkdtempSync(join(tmpdir(), 'uji-baca-'));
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
        plugins: [tiru],
        alias: { src: AKAR_SRC.replace(/\/$/, '') },
        define: { 'import.meta.env': JSON.stringify({ DEV: false }) },
      });
      m = createRequire(import.meta.url)(keluar);
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  for (const [kasus, tag, teks] of [
    ['unggah', 'button', 'Unggah'],
    ['unggahUlang', 'button', 'Unggah ulang'],
    ['lainnya', 'button', 'Keluar'],
  ]) {
    it(`tombol "${teks}": tulisan >= 4,5:1 biasa dan saat hover`, () => {
      for (const { nama, t } of SEMUA) {
        const html = m.render(kasus, t);
        const biasa = gaya(html, tag, teks);
        const hover = gaya(html, tag, teks, { hover: true });
        const { paper } = t.palette.background;
        assert.ok(kontras(biasa.color, paper) >= 4.5, `${nama}: ${biasa.color} di ${paper}`);
        assert.ok(kontras(hover.color, hover['background-color']) >= 4.5, `${nama} hover: ${hover.color} di ${hover['background-color']}`);
      }
    });
  }

  it('tautan lampiran tugas: tulisan >= 4,5:1 saat hover', () => {
    for (const { nama, t } of SEMUA) {
      const hover = gaya(m.render('tugas', t), 'a', 'a.pdf', { hover: true });
      assert.ok(kontras(hover.color, t.palette.action.hover) >= 4.5, `${nama}: ${hover.color} di ${t.palette.action.hover}`);
    }
  });

  it('nomor pertanyaan >= 4,5:1 di kedua mode', () => {
    for (const { nama, t } of SEMUA) {
      const { color, 'background-color': latar } = gaya(m.render('pertanyaan', t), 'div', '7', { daun: true });
      assert.ok(kontras(color, latar) >= 4.5, `${nama}: ${color} di ${latar}`);
    }
  });

  it('ikon ubin: di mode gelap >= 4,5:1 di atas paper, di mode terang warnanya tidak berubah', () => {
    const aksen = [m.UNGU_TUA, m.ORANYE_TUA, '#1864AB', '#1098AD', ...Object.values(m.AKSEN_DIMENSI)];
    for (const { mode, nama, t } of SEMUA) {
      for (const warna of [...aksen, t.palette.error.dark]) {
        const { color, bgcolor } = m.ubinIkon(t, warna);
        if (mode === 'light') assert.equal(color, warna);
        else assert.ok(kontras(color, bgcolor) >= 4.5, `${nama} ${warna}: ${color} di ${bgcolor}`);
      }
    }
  });

  it('pemilih bagian BK: keterangan tiap tab tersedia lewat tooltip', () => {
    const html = m.render('pemilih', SEMUA[0].t);
    const judul = [...html.matchAll(/<button[^>]*?\btitle="([^"]*)"/g)].map((c) => c[1]);
    assert.deepEqual(judul, m.BAGIAN.map((b) => b.keterangan));
  });
});
