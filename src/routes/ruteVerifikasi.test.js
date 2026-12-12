// Rute publik `/verifikasi/:nomor` (VD-W): terpasang di grup BlankLayout tanpa guard login, sebelum wildcard 404; tanpa
// nomor jatuh ke 404; pelacak rute telemetri mencatat pola, bukan nomor asli.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { matchRoutes } from 'react-router-dom';
import { JALUR_VERIFIKASI } from '../apps/verifikasi-dokumen/aturanVerifikasi.js';
import { RUTE_TIDAK_DIKENAL, daftarPolaRute, polaRute } from '../utils/telemetri/polaRute.js';

const router = readFileSync(fileURLToPath(new URL('./Router.jsx', import.meta.url)), 'utf8');
const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';

// Grup publik: dari `element: <BlankLayout />` sampai penutup array `children` (baris `{ path: '*' ... }`).
const awal = router.indexOf('element: <BlankLayout />');
const akhir = router.indexOf("{ path: '*', element: <Navigate to=\"/404\" /> }");
const grupPublik = router.slice(awal, akhir);

test('jalur verifikasi: /verifikasi/:nomor (hanya dengan nomor)', () => {
  assert.equal(JALUR_VERIFIKASI, '/verifikasi/:nomor');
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

test('pencocokan: nomor sungguhan cocok, /verifikasi tanpa nomor jatuh ke wildcard (404)', () => {
  const tabel = [{ path: '/', children: [{ path: '/404' }, { path: JALUR_VERIFIKASI }, { path: '*' }] }];
  const cocok = matchRoutes(tabel, `/verifikasi/${NOMOR}`);
  assert.equal(cocok.at(-1).route.path, JALUR_VERIFIKASI);
  assert.equal(cocok.at(-1).params.nomor, NOMOR);
  for (const jalur of ['/verifikasi', '/verifikasi/', '/verifikasi/a/b']) {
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
