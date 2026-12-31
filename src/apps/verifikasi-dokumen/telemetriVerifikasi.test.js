// Bukti (tanpa mengubah telemetri): nomor dan kode cek tidak lolos penyaring telemetri yang ada, dan klien verifikasi tidak
// dipasangi pencatat telemetri (interceptor hanya menempel di axiosInstance, lihat index.jsx).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { saringBreadcrumb, saringEvent, saringJalurApi } from '../../utils/telemetri/saring.js';

const NOMOR = 'ABN-2026-HMPQ-RSTV-WXYZ';
const KODE = 'ABCD-EFGH-JKMN';
const URL_API = `https://api.contoh.test/api/v1/public/verifikasi-dokumen/${NOMOR}?kode=${KODE}`;
const bocor = (nilai) => {
  const teks = JSON.stringify(nilai ?? '');
  return teks.includes('HMPQ') || teks.includes('ABN-') || teks.includes('ABCD') || teks.includes('JKMN') || /kode=/i.test(teks);
};

test('pola jalur API membuang nomor dan query kode', () => {
  assert.equal(bocor(saringJalurApi(URL_API)), false);
  assert.equal(bocor(saringJalurApi(`/api/v1/public/verifikasi-dokumen/${NOMOR}`)), false);
});

test('breadcrumb API dan event galat API tidak memuat nomor atau kode', () => {
  assert.equal(bocor(saringBreadcrumb({ category: 'api', data: { method: 'get', path: URL_API, status_code: 404 } })), false);
  const event = saringEvent(
    {
      exception: { values: [{ type: 'AxiosError', value: `Request failed ${URL_API}` }] },
      request: { url: `https://app.contoh.test/verifikasi/${NOMOR}#kode=ABCDEFGHJKMN` },
      tags: { kode: KODE }, extra: { nomor: NOMOR },
    },
    { konteks: { rute: '/verifikasi/:nomor' }, api: { metode: 'get', jalur: URL_API, status: 404, kode: 'DOKUMEN_TIDAK_DITEMUKAN' } },
    { rute: new Set(['/verifikasi/:nomor']), kode: new Set() },
  );
  assert.equal(bocor(event), false);
  assert.equal(event.tags.rute, '/verifikasi/:nomor');
});

test('hanya axiosInstance yang disambung ke telemetri; klien verifikasi bukan', () => {
  const indeks = readFileSync(fileURLToPath(new URL('../../index.jsx', import.meta.url)), 'utf8');
  assert.match(indeks, /mulaiTelemetri\(\{ store, klienHttp: axiosInstance, rute: Router \}\)/);
  const klien = readFileSync(fileURLToPath(new URL('./apiVerifikasiDokumen.js', import.meta.url)), 'utf8');
  assert.doesNotMatch(klien.replace(/\/\/.*$/gm, ''), /telemetri|axiosInstance/);
});
