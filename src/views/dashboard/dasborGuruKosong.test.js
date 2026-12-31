// Dashboard Guru Sekolah saat datanya KOSONG. `KeadaanKosong` (dan token `theme.custom` yang dibacanya) hanya terpasang pada
// daftar kosong, sehingga akun berdata lengkap tidak pernah memicu galat yang terjadi di staging. Halaman, kartu, hook data,
// TanStack Query, MUI, dan tema dari `susunTema` semuanya NYATA; hanya `axiosInstance` yang ditiru.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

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

const ENTRI = `
import { renderToStaticMarkup } from 'react-dom/server';
import { ThemeProvider } from '@mui/material/styles';
import { Provider } from 'react-redux';
import { StaticRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import GuruSekolah from 'src/views/dashboard/GuruSekolah';

const store = configureStore({
  reducer: {
    user: (s = { userId: 1, name: 'Guru Uji', timezone_sekolah: 'Asia/Jakarta' }) => s,
    customizer: (s = { isCardShadow: true, isBorderRadius: 7 }) => s,
  },
});

/** Merender berulang sampai semua kueri aktif yang didaftarkan halaman sudah dijawab jaringan tiruan. */
export const tampilkan = async (tema) => {
  const klien = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  const render = () => renderToStaticMarkup(
    <Provider store={store}>
      <QueryClientProvider client={klien}>
        <ThemeProvider theme={tema}>
          <StaticRouter location="/dashboard/guru-sekolah"><GuruSekolah /></StaticRouter>
        </ThemeProvider>
      </QueryClientProvider>
    </Provider>,
  );
  let html = render();
  for (let putaran = 0; putaran < 8; putaran += 1) {
    const menunggu = klien.getQueryCache().getAll().filter((q) => q.state.status === 'pending' && q.options.enabled !== false);
    if (menunggu.length === 0) return html;
    await Promise.all(menunggu.map((q) => q.fetch()));
    html = render();
  }
  throw new Error('kueri tidak pernah selesai');
};
`;

const TIRUAN_HTTP = `
export default { get: async (url) => ({ status: 200, data: globalThis.__jawab(url) }), post: async () => ({ data: {} }) };
`;

let m;
before(async () => {
  const folder = mkdtempSync(join(tmpdir(), 'uji-dasbor-'));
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
      loader: { '.png': 'empty', '.svg': 'empty', '.jpg': 'empty', '.css': 'empty' },
      plugins: [{
        name: 'jaringan-tiruan',
        setup(b) {
          b.onResolve({ filter: /utils\/axiosInstance$/ }, () => ({ path: 'http', namespace: 'tiruan' }));
          b.onLoad({ filter: /.*/, namespace: 'tiruan' }, () => ({ contents: TIRUAN_HTTP, loader: 'js' }));
        },
      }],
    });
    m = createRequire(import.meta.url)(keluar);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

const SEMESTER = { id: 's1', is_aktif: true, label: 'Ganjil 2026/2027' };
const PENUGASAN = { id: 'p1', mata_pelajaran: { nama: 'Matematika' }, kelas: [{ id: 'k1', nama: 'VII A' }], dokumen: [] };

const HARI_INI = {
  tanggal: '2026-12-16', zona: 'Asia/Jakarta', keadaan: 'BISA_MASUK', status: null, jam_masuk: '07:00:00', jam_pulang: '15:00:00',
  masuk_at: null, pulang_at: null, terlambat_menit: null, hasil_lokasi: null, tanda: [],
};

const pasangJawaban = (penugasan) => {
  const diminta = [];
  globalThis.__jawab = (url) => {
    diminta.push(url);
    if (url.endsWith('/presensi-pegawai/hari-ini')) return { data: HARI_INI };
    if (url.endsWith('/presensi-pegawai/riwayat')) return { data: { daftar: [] } };
    if (url.endsWith('/referensi/semester')) return { data: [SEMESTER] };
    if (url.endsWith('/guru/perangkat-ajar')) return { data: penugasan };
    return { data: [] };
  };
  return diminta;
};

const KEADAAN = [
  ['penugasan tanpa dokumen', [PENUGASAN], ['Tidak ada tenggat mendatang', 'Tidak ada dokumen di sini']],
  ['daftar penugasan kosong', [], ['Belum ada penugasan mengajar']],
];

describe('Dashboard Guru Sekolah dengan data kosong', () => {
  for (const mode of ['light', 'dark']) {
    for (const [nama, penugasan, teks] of KEADAAN) {
      it(`${mode}, ${nama}: tampil tanpa melempar`, async () => {
        const diminta = pasangJawaban(penugasan);
        const html = await m.tampilkan(susunTema({ mode, namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' }));
        assert.ok(diminta.some((u) => u.endsWith('/guru/perangkat-ajar')), `perangkat ajar diminta: ${diminta.join(', ')}`);
        teks.forEach((t) => assert.ok(html.includes(t), `${t}`));
      });
    }
  }
});
