// Halaman kebijakan privasi: tidak ada kotak kode kosong yang tampil sebagai balok abu-abu.
import { it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from './ujiKomponen.js';

it('bagian berbagi data tidak memuat kotak kode kosong', async () => {
  const m = await muatModulUji({ halaman: 'src/views/privacy-policy/PrivacyPolicy.jsx' });
  const pohon = renderDangkal(m.halaman.default).render();
  assert.ok(cariSemua(pohon, (e) => e.props.id === 'berbagi').length === 1, 'bagian 6 ikut diperiksa');
  const kosong = cariSemua(pohon, (e) => e.props.component === 'code' && !String(e.props.children ?? '').trim());
  assert.equal(kosong.length, 0);
});
