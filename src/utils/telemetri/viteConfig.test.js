// Gerbang waktu-build harus sama dengan gerbang waktu-jalan: bila Sentry mati saat aplikasi berjalan, SDK dan
// daftar potongan tidak ikut dibundel. Yang diuji `vite.config.js` yang sesungguhnya.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import susun from '../../../vite.config.js';

const DSN = 'https://publik@sentry.tiruan.test/1';
let sebelumnya;

before(() => {
  sebelumnya = process.env.VITE_SENTRY_DSN;
});
after(() => {
  if (sebelumnya === undefined) delete process.env.VITE_SENTRY_DSN;
  else process.env.VITE_SENTRY_DSN = sebelumnya;
});

// `process.env` mengalahkan berkas `.env`, jadi hasilnya tidak bergantung pada mesin yang menjalankan uji.
const hasilBuild = (mode, dsn) => {
  process.env.VITE_SENTRY_DSN = dsn;
  const konfigurasi = susun({ command: 'build', mode });
  return {
    nyala: konfigurasi.define['import.meta.env.VITE_SENTRY_NYALA'],
    daftarPotongan: konfigurasi.plugins.some((p) => p?.name === 'abseninaja-daftar-bundel'),
  };
};

describe('vite build dan Sentry', () => {
  it('--mode test tidak membundel SDK maupun daftar potongan walau DSN terisi', () => {
    assert.deepEqual(hasilBuild('test', DSN), { nyala: 'false', daftarPotongan: false });
  });

  it('build produksi dengan DSN sah membundelnya', () => {
    assert.deepEqual(hasilBuild('production', DSN), { nyala: 'true', daftarPotongan: true });
  });

  it('build produksi tanpa DSN tidak membundelnya', () => {
    assert.deepEqual(hasilBuild('production', ''), { nyala: 'false', daftarPotongan: false });
  });
});
