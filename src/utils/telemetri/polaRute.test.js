import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { matchRoutes } from 'react-router-dom';
import { buatRuteAktivasi } from '../../routes/ruteAktivasi.js';
import { polaRute, RUTE_TIDAK_DIKENAL } from './polaRute.js';
import { saringRute } from './saring.js';

const rute = [
  { path: '/', children: [{ path: '/', element: 1 }, { path: '/blog/:slug', element: 1 }, ...buatRuteAktivasi(1)] },
  {
    path: '/',
    children: [{
      path: 'dashboard/admin-sekolah',
      children: [{ path: '', element: 1 }, { path: 'siswa/edit/:id', element: 1 }],
    }],
  },
  { path: '*', element: 1 },
];
const pola = (jalur) => polaRute(matchRoutes(rute, jalur));

describe('polaRute', () => {
  it('menghasilkan pola, bukan alamat asli', () => {
    assert.equal(pola('/dashboard/admin-sekolah/siswa/edit/550e8400-e29b-41d4-a716-446655440000'), '/dashboard/admin-sekolah/siswa/edit/:id');
    assert.equal(pola('/dashboard/admin-sekolah'), '/dashboard/admin-sekolah');
    assert.equal(pola('/blog/cerita-budi'), '/blog/:slug');
    assert.equal(pola('/'), '/');
  });

  it('tautan aktivasi menjadi pola tanpa tokennya', () => {
    const hasil = pola('/aktivasi/Tok3nKarangan');
    assert.ok(!hasil.includes('Tok3nKarangan'));
    assert.match(hasil, /^\/aktivasi\/:[A-Za-z]+$/);
  });

  it('alamat yang tidak cocok menjadi penanda tetap', () => {
    assert.equal(pola('/apa/saja/9988'), RUTE_TIDAK_DIKENAL);
    assert.equal(polaRute(null), RUTE_TIDAK_DIKENAL);
  });

  it('semua hasilnya lolos penyaring rute', () => {
    for (const jalur of ['/', '/aktivasi/x1', '/blog/x', '/dashboard/admin-sekolah/siswa/edit/9', '/tak-ada']) {
      assert.equal(saringRute(pola(jalur)), pola(jalur), jalur);
    }
  });
});
