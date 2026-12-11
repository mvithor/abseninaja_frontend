import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  QUERY_KEY_WHATSAPP_STATUS,
  bacaBarisSesiWhatsapp,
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

test('baris Sesi WhatsApp disembunyikan untuk galat jaringan, galat server, dan nonaktif', () => {
  assert.equal(bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ isError: true, error: galatJaringan })), null);
  assert.equal(bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ isError: true, error: { response: { status: 500 } } })), null);
  assert.equal(bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ isError: true, error: galatNonaktif })), null);
  assert.equal(bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ data: { aktif: false, data: [] } })), null);
});

test('kontrol positif: baris Sesi WhatsApp tetap tampil untuk aktif, terhubung, dan memuat', () => {
  assert.deepEqual(
    bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ data: { data: [{ status: 'connected' }] } })),
    { label: 'Aktif', terhubung: true },
  );
  assert.deepEqual(
    bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ data: { data: [] } })),
    { label: 'Tidak aktif', terhubung: false },
  );
  assert.deepEqual(
    bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ data: { data: [{ status: 'disconnected' }] } })),
    { label: 'Tidak aktif', terhubung: false },
  );
  assert.deepEqual(
    bacaBarisSesiWhatsapp(evaluasiStatusWhatsapp({ isPending: true })),
    { label: 'Belum diketahui', terhubung: false },
  );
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
    '../../../components/dashboards-admin-sekolah/StatistikSekolah.jsx',
    '../../../components/dashboards-admin-sekolah/DashboardHeader.jsx',
    '../../../layouts/full/vertical/sidebar/SidebarItems.jsx',
  ]) {
    assert.doesNotMatch(baca(rel), /wa\/session/, rel);
  }
});

test('sambungan StatistikSekolah: baris dijaga bacaBarisSesiWhatsapp, bukan fiturNonaktif', () => {
  const kartu = baca('../../../components/dashboards-admin-sekolah/StatistikSekolah.jsx');
  assert.match(kartu, /bacaBarisSesiWhatsapp\(\{ fiturStatus, sesiTerhubung \}\)/);
  assert.match(kartu, /\{barisSesiWa && \(/);
  assert.doesNotMatch(kartu, /fiturNonaktif/);
});
