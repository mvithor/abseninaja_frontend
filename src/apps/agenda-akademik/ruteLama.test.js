// Tautan lama ke halaman form agenda dan libur nasional dialihkan ke daftar (tambah dan ubah kini hanya lewat dialog).
// Router.jsx tidak dapat dimuat tanpa peramban, jadi sumbernya dibaca sebagai teks (pola netlifyToml.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { URL_AGENDA, URL_LIBUR_NASIONAL } from './rute.js';

const sumber = readFileSync(new URL('../../routes/Router.jsx', import.meta.url), 'utf8');
const RUTE = [
  ['agenda-akademik/tambah', URL_AGENDA],
  ['agenda-akademik/edit/:id', URL_AGENDA],
  ['libur-nasional/tambah', URL_LIBUR_NASIONAL],
  ['libur-nasional/edit/:id', URL_LIBUR_NASIONAL],
];

test('empat rute form lama menjadi <Navigate replace> ke daftarnya (tautan lama tidak patah)', () => {
  for (const [jalur, tujuan] of RUTE) {
    const baris = sumber.split('\n').find((b) => b.includes(`path: '${jalur}'`));
    assert.ok(baris, `rute ${jalur} masih ada`);
    assert.match(baris, new RegExp(`element: <Navigate to="${tujuan}" replace />`), jalur);
  }
});

test('daftar dan Tempel Massal tetap halamannya sendiri; rute daftar tidak ikut dialihkan', () => {
  assert.match(sumber, /path: 'agenda-akademik', element: <AgendaList\/>/);
  assert.match(sumber, /path: 'libur-nasional', element: <LiburNasionalList \/>/);
  assert.match(sumber, /path: 'libur-nasional\/tempel', element: <LiburNasionalTempel \/>/);
});

test('halaman form yang dialihkan tidak lagi diimpor dan berkasnya sudah dihapus', () => {
  for (const nama of ['AgendaAdd', 'AgendaEdit', 'LiburNasionalAdd', 'LiburNasionalEdit']) {
    assert.doesNotMatch(sumber, new RegExp(`\\b${nama}\\b`), nama);
  }
  for (const jalur of [
    '../../views/apps/admin-sekolah/agenda-akademik/AgendaAdd.jsx',
    '../../views/apps/admin-sekolah/agenda-akademik/AgendaEdit.jsx',
    '../../views/apps/super-admin/libur-nasional/LiburNasionalAdd.jsx',
    '../../views/apps/super-admin/libur-nasional/LiburNasionalEdit.jsx',
    '../admin-sekolah/agenda-akademik/Form/AgendaForm.jsx',
    '../super-admin/libur-nasional/LiburForm.jsx',
  ]) {
    assert.equal(existsSync(new URL(jalur, import.meta.url)), false, jalur);
  }
});
