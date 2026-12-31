// Tanpa DSN (kosong, tidak sah, atau lingkungan uji otomatis) tidak boleh ada klien SDK dan tidak boleh ada
// permintaan jaringan, apa pun yang dilakukan aplikasi. Berkas ini sengaja terpisah: `node --test` menjalankan tiap
// berkas dalam prosesnya sendiri, sehingga `Sentry.getClient()` benar-benar kosong sampai kendali di akhir.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Sentry from '@sentry/react';
import { bacaKonfigurasi } from './konfigurasi.js';
import { buatTelemetri, sambungkanAplikasi } from './telemetri.js';
import { pasangKlien } from './klienSentry.js';

const DSN_TIRUAN = 'https://kunci@localhost.invalid/1';
const UMPAN = 'RahasiaUmpanTanpaDsn9911';

const KEADAAN = [
  ['tanpa variabel sama sekali', {}],
  ['DSN kosong', { VITE_SENTRY_DSN: '' }],
  ['DSN hanya spasi', { VITE_SENTRY_DSN: '   ' }],
  ['DSN terisi tetapi lingkungan uji otomatis (MODE=test)', { VITE_SENTRY_DSN: DSN_TIRUAN, MODE: 'test' }],
  ['DSN lewat http (bukan https)', { VITE_SENTRY_DSN: 'http://kunci@localhost.invalid/1' }],
  ['DSN tanpa kunci publik', { VITE_SENTRY_DSN: 'https://localhost.invalid/1' }],
  ['DSN tanpa nomor proyek', { VITE_SENTRY_DSN: 'https://kunci@localhost.invalid/proyek' }],
  ['DSN bukan alamat', { VITE_SENTRY_DSN: UMPAN }],
  ['hanya token unggah yang ada', { SENTRY_AUTH_TOKEN: UMPAN, SENTRY_ORG: 'o', SENTRY_PROJECT: 'p' }],
];

const permintaan = [];
const fetchAsli = globalThis.fetch;
globalThis.fetch = async (...argumen) => { permintaan.push(argumen); throw new Error('jaringan tidak boleh dipakai'); };
after(() => { globalThis.fetch = fetchAsli; });

const pakaiAplikasi = async (telemetri) => {
  const pemanggilan = [];
  const target = { addEventListener: (nama) => pemanggilan.push(`dengar:${nama}`) };
  const store = { getState: () => ({ user: { isLoggedIn: true, userId: 1, role: 'siswa', accessToken: UMPAN } }), subscribe: () => { pemanggilan.push('langgan'); } };
  const klienHttp = { interceptors: { response: { use: () => pemanggilan.push('pencegat') } } };
  sambungkanAplikasi({
    telemetri, target, store, klienHttp, cocokkanRute: () => '/', dekode: () => ({}), daftarRute: new Set(['/']), berkas: new Map(),
  });
  telemetri.mulai();
  telemetri.tangkap(new Error(UMPAN), { mekanisme: 'generic' });
  telemetri.tangkap(Object.assign(new Error(UMPAN), { response: { status: 500, data: { kode: UMPAN } } }), { mekanisme: 'axios' });
  telemetri.jejak({ category: 'api', data: { method: 'GET', path: `/api/v1/siswa/${UMPAN}`, status_code: 500 } });
  telemetri.setPengguna({ id: 1, email: UMPAN });
  telemetri.kosongkanJejak();
  await telemetri.siap();
  return pemanggilan;
};

describe('tanpa DSN: tidak ada klien dan tidak ada jaringan', () => {
  for (const [nama, env] of KEADAAN) {
    it(`${nama}: konfigurasi mati, SDK tidak dimuat, tidak ada pendengar, pencegat, klien, atau permintaan`, async () => {
      const konfigurasi = bacaKonfigurasi(env);
      assert.equal(konfigurasi, null);
      let dimuat = 0;
      const telemetri = buatTelemetri({ konfigurasi, muatKlien: async () => { dimuat += 1; return { pasangKlien }; } });
      assert.equal(telemetri.aktif, false);
      assert.deepEqual(await pakaiAplikasi(telemetri), []);
      assert.equal(dimuat, 0);
      assert.equal(Sentry.getClient(), undefined);
      assert.deepEqual(permintaan, []);
    });
  }

  it('DSN sah tetapi SDK tidak ikut dibundel (gerbang waktu-build mati): tetap mati total', async () => {
    const konfigurasi = bacaKonfigurasi({ VITE_SENTRY_DSN: DSN_TIRUAN });
    assert.ok(konfigurasi, 'kendali: DSN ini sah');
    const telemetri = buatTelemetri({ konfigurasi, muatKlien: null });
    assert.equal(telemetri.aktif, false);
    assert.deepEqual(await pakaiAplikasi(telemetri), []);
    assert.equal(Sentry.getClient(), undefined);
    assert.deepEqual(permintaan, []);
  });

  // Kendali, harus paling akhir: DSN sah dan SDK dimuat membuat klien. Tanpa ini pemeriksaan di atas bisa lulus
  // karena `getClient()` memang tidak pernah terisi dalam uji ini.
  it('kendali: dengan DSN sah klien dibuat dan memakai transport yang diberikan, bukan jaringan', async () => {
    const amplop = [];
    const konfigurasi = bacaKonfigurasi({ VITE_SENTRY_DSN: DSN_TIRUAN, VITE_SENTRY_ENVIRONMENT: 'uji' });
    const telemetri = buatTelemetri({
      konfigurasi,
      muatKlien: async () => ({
        pasangKlien: (opsi) => pasangKlien({
          ...opsi,
          transport: () => ({ send: async (isi) => { amplop.push(isi); return { statusCode: 200 }; }, flush: async () => true }),
        }),
      }),
    });
    assert.equal(telemetri.aktif, true);
    telemetri.mulai();
    await telemetri.siap();
    assert.ok(Sentry.getClient(), 'klien tidak dibuat: kendali tak bermakna');
    telemetri.tangkap(new TypeError('x is not a function'), { mekanisme: 'generic' });
    await Sentry.flush(2000);
    await Sentry.close(500);
    assert.equal(amplop.length, 1);
    assert.deepEqual(permintaan, []);
  });
});
