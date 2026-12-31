// Rute publik `/verifikasi/:nomor` (VD-W) dan `/verifikasi` (isian nomor bagi pembaca tanpa pemindai QR): terpasang di grup
// BlankLayout tanpa guard login, sebelum wildcard 404; pelacak rute telemetri mencatat pola, bukan nomor asli.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { matchRoutes } from 'react-router-dom';
import { JALUR_CARI_VERIFIKASI, JALUR_VERIFIKASI } from '../apps/verifikasi-dokumen/aturanVerifikasi.js';
import { muatModulUji } from '../utils/ujiKomponen.js';
import { RUTE_TIDAK_DIKENAL, daftarPolaRute, polaRute } from '../utils/telemetri/polaRute.js';

const router = readFileSync(fileURLToPath(new URL('./Router.jsx', import.meta.url)), 'utf8');
const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';

// Grup publik: dari `element: <BlankLayout />` sampai penutup array `children` (baris `{ path: '*' ... }`).
const awal = router.indexOf('element: <BlankLayout />');
const akhir = router.indexOf("{ path: '*', element: <Navigate to=\"/404\" /> }");
const grupPublik = router.slice(awal, akhir);

test('jalur verifikasi: /verifikasi/:nomor dan /verifikasi', () => {
  assert.equal(JALUR_VERIFIKASI, '/verifikasi/:nomor');
  assert.equal(JALUR_CARI_VERIFIKASI, '/verifikasi');
});

// Tabel rute PRODUKSI (Router.jsx dibundel), dicocokkan dengan matchRoutes yang asli. Hanya pustaka tampilan yang ditiru.
const TIRUAN_ROUTER = `
export const Navigate = function Navigate() { return null; };
export const Outlet = function Outlet() { return null; };
export const Link = function Link() { return null; };
export const NavLink = function NavLink() { return null; };
export const useNavigate = () => () => {};
export const useParams = () => ({});
export const useLocation = () => ({ pathname: '/', search: '' });
export const useSearchParams = () => [new URLSearchParams(), () => {}];
export const useOutletContext = () => ({});
export const matchPath = () => null;
`;
const HOOK_PANTAU = [...readFileSync(new URL('../components/wali-mobile/useMobileWali.js', import.meta.url), 'utf8')
  .matchAll(/^export const (use\w+)/gm)].map((cocok) => `export const ${cocok[1]} = () => ({});`).join('\n');

/** Nama halaman di balik `Loadable(lazy(...))`. */
const namaHalaman = async (elemen) => {
  const malas = elemen.type(elemen.props).props.children.type;
  for (;;) {
    try {
      return malas._init(malas._payload).name;
    } catch (janji) {
      if (typeof janji?.then !== 'function') throw janji;
      await janji;
    }
  }
};

test('tabel rute produksi: /verifikasi membuka isian nomor tanpa penjaga, /verifikasi/:nomor tidak berubah, sisanya 404', async () => {
  const m = await muatModulUji({ router: './routes/Router.jsx' }, {
    tiruan: { '^react-router-dom$': TIRUAN_ROUTER, 'wali-mobile/useMobileWali$': HOOK_PANTAU },
  });
  const cocok = (jalur) => matchRoutes(m.router.default, jalur).at(-1);
  for (const [jalur, halaman] of [
    ['/verifikasi', 'CariDokumen'], ['/verifikasi/', 'CariDokumen'], [`/verifikasi/${NOMOR}`, 'VerifikasiDokumen'],
  ]) {
    const rantai = matchRoutes(m.router.default, jalur);
    assert.equal(rantai.length, 2, `${jalur}: hanya tata letak kosong lalu halaman, tanpa penjaga`);
    assert.equal(await namaHalaman(rantai.at(-1).route.element), halaman, jalur);
  }
  assert.equal(cocok('/verifikasi/a/b').route.path, '*');
  for (const jalur of ['/dashboard/admin-sekolah/whatsapp', '/dashboard/admin-sekolah/wa-template', '/dashboard/admin-sekolah/wa-template/edit/1', '/dashboard/admin-sekolah/kategori-template', '/dashboard/admin-sekolah/kategori-template/tambah-template']) {
    const rute = cocok(jalur).route;
    assert.equal(rute.path, '*', jalur);
    assert.equal(rute.element.props.to, '/404', jalur);
  }
});

test('Router.jsx: rute verifikasi di grup BlankLayout, sebelum wildcard, tanpa ProtectedRoute atau gerbang', () => {
  assert.ok(awal > -1 && akhir > awal, 'grup BlankLayout dengan wildcard ditemukan');
  assert.match(grupPublik, /\{ path: JALUR_VERIFIKASI, element: <VerifikasiDokumen \/> \}/);
  assert.doesNotMatch(grupPublik, /ProtectedRoute|Gerbang|allowedRoles|requirePortal/);
  // Hanya satu pemasangan, dan bukan di grup FullLayout (yang berisi guard login).
  assert.equal(router.split('JALUR_VERIFIKASI').length - 1, 2, 'satu impor, satu pemakaian');
  const grupPenuh = router.slice(akhir);
  assert.doesNotMatch(grupPenuh, /VerifikasiDokumen/);
});

test('Router.jsx: penangkap kode dipasang saat modul dimuat (sebelum BrowserRouter membaca lokasi), tanpa menyentuh index.jsx', () => {
  assert.match(router, /import \{ pasangPenangkapKode \} from "\.\.\/apps\/verifikasi-dokumen\/penangkapKode";/);
  const panggilan = router.indexOf('\npasangPenangkapKode();');
  assert.ok(panggilan > -1, 'dipanggil di tingkat modul');
  assert.ok(panggilan < router.indexOf('const Router = ['), 'sebelum susunan rute dibuat');
  const indeks = readFileSync(fileURLToPath(new URL('../index.jsx', import.meta.url)), 'utf8');
  assert.match(indeks, /import Router from '\.\/routes\/Router';/);
  assert.ok(indeks.indexOf("import Router from './routes/Router'") < indeks.indexOf('createRoot('), 'Router dievaluasi sebelum render pertama');
  assert.doesNotMatch(indeks, /penangkapKode|verifikasi-dokumen/);
});

test('Router.jsx: halaman dimuat lazy lewat Loadable dari views/verifikasi-dokumen', () => {
  assert.match(router, /const VerifikasiDokumen = Loadable\(lazy\(\(\) => import\('\.\.\/views\/verifikasi-dokumen\/VerifikasiDokumen'\)\)\);/);
});

test('pencocokan: nomor sungguhan cocok, /verifikasi tanpa nomor ke isian nomor, jalur lain ke wildcard (404)', () => {
  const tabel = [{ path: '/', children: [{ path: '/404' }, { path: JALUR_CARI_VERIFIKASI }, { path: JALUR_VERIFIKASI }, { path: '*' }] }];
  const cocok = matchRoutes(tabel, `/verifikasi/${NOMOR}`);
  assert.equal(cocok.at(-1).route.path, JALUR_VERIFIKASI);
  assert.equal(cocok.at(-1).params.nomor, NOMOR);
  assert.equal(matchRoutes(tabel, '/verifikasi').at(-1).route.path, JALUR_CARI_VERIFIKASI);
  for (const jalur of ['/verifikasi/a/b']) {
    assert.equal(matchRoutes(tabel, jalur).at(-1).route.path, '*', jalur);
  }
});

test('PelacakRute: yang tercatat pola /verifikasi/:nomor, bukan nomor asli; tanpa nomor menjadi tidak-dikenal', () => {
  const tabel = [{ path: '/', children: [{ path: JALUR_VERIFIKASI }, { path: '*' }] }];
  const pola = polaRute(matchRoutes(tabel, `/verifikasi/${NOMOR}`));
  assert.equal(pola, '/verifikasi/:nomor');
  assert.equal(pola.includes('ABN'), false);
  assert.ok(daftarPolaRute(tabel).has('/verifikasi/:nomor'), 'pola ada di daftar izin telemetri');
  assert.equal(daftarPolaRute(tabel).has(`/verifikasi/${NOMOR}`), false);
  assert.equal(polaRute(matchRoutes(tabel, '/verifikasi')), RUTE_TIDAK_DIKENAL);
});
