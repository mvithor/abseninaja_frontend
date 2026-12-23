import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  QUERY_KEY_WHATSAPP_STATUS,
  bolehUlangKueriStatusSaatPasang,
  bolehUlangKueriStatusWhatsapp,
  buatOpsiKueriStatusWhatsapp,
  evaluasiStatusWhatsapp,
} from './statusWhatsapp.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const galatJaringan = Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' });
const galatNonaktif = { response: { status: 503, data: { kode: 'WHATSAPP_NONAKTIF', msg: 'Layanan WhatsApp tidak resmi sedang dinonaktifkan.' } } };

test('galat jaringan atau CORS (tanpa response) menghasilkan keadaan galat tanpa klaim aktif atau nonaktif', () => {
  const hasil = evaluasiStatusWhatsapp({ isError: true, error: galatJaringan });
  assert.equal(hasil.fiturStatus, 'galat');
  assert.equal(hasil.fiturAktif, null);
  assert.equal(hasil.fiturNonaktif, false);
  assert.equal(hasil.sesiTerhubung, null);
});

test('galat jaringan, galat server, dan nonaktif tidak pernah mengklaim sesi terhubung', () => {
  for (const masukan of [
    { isError: true, error: galatJaringan }, { isError: true, error: { response: { status: 500 } } },
    { isError: true, error: galatNonaktif }, { data: { aktif: false, data: [] } },
  ]) assert.notEqual(evaluasiStatusWhatsapp(masukan).sesiTerhubung, true);
});

test('kontrol positif: terhubung, tidak terhubung, dan memuat dibedakan', () => {
  assert.equal(evaluasiStatusWhatsapp({ data: { data: [{ status: 'connected' }] } }).sesiTerhubung, true);
  assert.equal(evaluasiStatusWhatsapp({ data: { data: [] } }).sesiTerhubung, false);
  assert.equal(evaluasiStatusWhatsapp({ data: { data: [{ status: 'disconnected' }] } }).sesiTerhubung, false);
  assert.equal(evaluasiStatusWhatsapp({ isPending: true }).sesiTerhubung, null);
});

test('aturan ulang kueri: galat jaringan, nonaktif, dan 4xx tidak diulang; galat server diulang sekali', () => {
  assert.equal(bolehUlangKueriStatusWhatsapp(0, galatJaringan), false);
  assert.equal(bolehUlangKueriStatusWhatsapp(0, galatNonaktif), false);
  assert.equal(bolehUlangKueriStatusWhatsapp(0, { response: { status: 403 } }), false);
  assert.equal(bolehUlangKueriStatusWhatsapp(0, { response: { status: 500 } }), true);
  assert.equal(bolehUlangKueriStatusWhatsapp(0, { response: { status: 503, data: { kode: 'LAIN' } } }), true);
  assert.equal(bolehUlangKueriStatusWhatsapp(1, { response: { status: 500 } }), false);
});

test('pengamat baru tidak memicu ulang kueri yang gagal karena jaringan atau 503 WHATSAPP_NONAKTIF, tetapi kueri baru dan galat server tetap', () => {
  assert.equal(bolehUlangKueriStatusSaatPasang(galatJaringan), false);
  assert.equal(bolehUlangKueriStatusSaatPasang(galatNonaktif), false);
  assert.equal(bolehUlangKueriStatusSaatPasang(undefined), true);
  assert.equal(bolehUlangKueriStatusSaatPasang(null), true);
  assert.equal(bolehUlangKueriStatusSaatPasang({ response: { status: 500 } }), true);
});

test('sambungan hook: satu kunci dan satu staleTime dipakai bersama, aturan ulang dari statusWhatsapp', () => {
  const hook = baca('./useStatusWhatsapp.js');
  assert.match(hook, /useQuery\(buatOpsiKueriStatusWhatsapp\(\{/);
  assert.match(hook, /galatTersimpan,/);
  const opsi = buatOpsiKueriStatusWhatsapp({ queryFn: () => null, galatTersimpan: undefined });
  assert.equal(opsi.queryKey, QUERY_KEY_WHATSAPP_STATUS);
  assert.equal(opsi.staleTime, 60000);
  assert.equal(opsi.retry, bolehUlangKueriStatusWhatsapp);
  assert.equal(opsi.retryOnMount, true);
  assert.match(hook, /getQueryState\(QUERY_KEY_WHATSAPP_STATUS\)/);
  assert.deepEqual([...QUERY_KEY_WHATSAPP_STATUS], ['waSessionStatus']);
  // Tidak ada komponen yang membuat kueri status WhatsApp sendiri dengan kunci lain.
  for (const rel of [
    '../../../layouts/admin-sekolah/useMenuAdmin.js',
    '../../../layouts/full/vertical/sidebar/SidebarItems.jsx',
  ]) {
    assert.doesNotMatch(baca(rel), /wa\/session/, rel);
  }
});
