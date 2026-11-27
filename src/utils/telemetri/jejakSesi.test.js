// Jejak (breadcrumb) milik satu sesi tidak menempel pada event sesudah keluar atau pada event akun berikutnya.
// SDK Sentry asli, transport palsu, penyaring asli.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Sentry from '@sentry/react';
import { buatTelemetri, sambungkanAplikasi } from './telemetri.js';
import { pasangKlien } from './klienSentry.js';

const RUTE = ['/a', '/b', '/login'];
const A = { isLoggedIn: true, userId: 1, role: 'admin sekolah', accessToken: 'token-a' };
const B = { isLoggedIn: true, userId: 2, role: 'pegawai', accessToken: 'token-b' };
const KELUAR = { isLoggedIn: false, userId: null, role: '', accessToken: null };

const amplop = [];
let sesi = A;
const pelanggan = [];
const store = { getState: () => ({ user: sesi }), subscribe: (fn) => pelanggan.push(fn) };
let telemetri;
let nomor = 0;

const ganti = (baru) => { sesi = baru; pelanggan.forEach((fn) => fn()); };
const ke = (rute) => telemetri.jejak({ category: 'navigation', data: { to: rute } });
/** Menangkap satu galat lalu mengembalikan tujuan navigasi pada jejak event itu. */
const jejakEvent = async () => {
  nomor += 1;
  amplop.length = 0;
  const galat = new Error(`galat ${nomor}`);
  galat.name = nomor % 2 ? 'TypeError' : 'RangeError';
  telemetri.tangkap(galat);
  await Sentry.flush(2000);
  assert.equal(amplop.length, 1);
  return (amplop[0][1][0][1].breadcrumbs ?? []).map((j) => j.data.to);
};

before(async () => {
  telemetri = buatTelemetri({
    konfigurasi: { dsn: 'https://publik@sentry.tiruan.test/1', lingkungan: 'uji' },
    muatKlien: async () => ({
      pasangKlien: (opsi) => pasangKlien({
        ...opsi,
        transport: () => ({ send: async (isi) => { amplop.push(isi); return {}; }, flush: async () => true }),
      }),
    }),
  });
  sambungkanAplikasi({
    telemetri,
    target: new EventTarget(),
    store,
    klienHttp: { interceptors: { response: { use: () => {} } } },
    cocokkanRute: () => undefined,
    daftarRute: new Set(RUTE),
    berkas: new Map(),
    dekode: () => ({}),
  });
  // Selama SDK masih dimuat: antrean penuh jejak akun A, lalu akun B masuk.
  for (let i = 0; i < 40; i += 1) ke('/a');
  ganti(B);
  await telemetri.siap();
});

after(async () => { await Sentry.close(500); });

describe('jejak per sesi', () => {
  it('pergantian akun selagi SDK dimuat, dengan antrean penuh, tetap mengosongkan jejak', async () => {
    assert.deepEqual(await jejakEvent(), []);
  });

  it('sesi yang sama mengumpulkan jejaknya, juga sesudah tokennya diperbarui', async () => {
    ke('/a');
    ganti({ ...B, accessToken: 'token-b-baru' });
    ke('/b');
    assert.deepEqual(await jejakEvent(), ['/a', '/b']);
  });

  it('keluar mengosongkan jejak', async () => {
    ke('/a');
    ganti(KELUAR);
    ke('/login');
    assert.deepEqual(await jejakEvent(), ['/login']);
  });

  it('masuk akun lain mengosongkan jejak, juga bila akun berganti tanpa keluar', async () => {
    ke('/login');
    ganti(A);
    assert.deepEqual(await jejakEvent(), []);
    ke('/a');
    ganti(B);
    ke('/b');
    assert.deepEqual(await jejakEvent(), ['/b']);
  });

  it('tanda masuk dicabut walau token belum berubah: dianggap keluar', async () => {
    ke('/a');
    ganti({ ...B, isLoggedIn: false });
    assert.deepEqual(await jejakEvent(), []);
    assert.equal(amplop[0][1][0][1].user, undefined);
  });
});
