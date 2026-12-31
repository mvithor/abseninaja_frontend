import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JALUR_AKTIVASI, buatRuteAktivasi } from './ruteAktivasi.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('buatRuteAktivasi mendaftarkan jalur /aktivasi/:token dan /auth/aktivasi/:token', () => {
  const penanda = { komponen: 'Activation' };
  const rute = buatRuteAktivasi(penanda);

  assert.deepEqual(JALUR_AKTIVASI, ['/aktivasi/:token', '/auth/aktivasi/:token']);
  assert.deepEqual(rute, [
    { path: '/aktivasi/:token', element: penanda },
    { path: '/auth/aktivasi/:token', element: penanda },
  ]);
});

test('Router.jsx menyebarkan buatRuteAktivasi(<Activation />) sebelum wildcard 404', () => {
  const router = baca('./Router.jsx');
  const idxRute = router.indexOf('...buatRuteAktivasi(<Activation />)');
  const idxWildcard = router.indexOf("{ path: '*', element: <Navigate to=\"/404\" /> }");
  assert.ok(idxRute > -1, 'Router.jsx harus memakai buatRuteAktivasi(<Activation />)');
  assert.ok(idxWildcard > idxRute, 'rute aktivasi harus terdaftar sebelum wildcard *');
});
