// Gerbang waktu-build harus sama dengan gerbang waktu-jalan: bila Sentry mati saat aplikasi berjalan, SDK dan
// daftar potongan tidak ikut dibundel. Yang diuji `vite.config.js` yang sesungguhnya.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import susun from '../../../vite.config.js';

const DSN = 'https://publik@sentry.tiruan.test/1';
const TOKEN_UMPAN = 'sntrys_TokenUnggahUmpanKarangan7788';
const VARIABEL = ['VITE_SENTRY_DSN', 'SENTRY_AUTH_TOKEN', 'SENTRY_ORG', 'SENTRY_PROJECT', 'COMMIT_REF'];
let sebelumnya;

before(() => {
  sebelumnya = Object.fromEntries(VARIABEL.map((nama) => [nama, process.env[nama]]));
});
after(() => {
  for (const [nama, nilai] of Object.entries(sebelumnya)) {
    if (nilai === undefined) delete process.env[nama];
    else process.env[nama] = nilai;
  }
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

describe('build tidak menanam rahasia ke bundel', () => {
  const susunTanpaDsn = (env) => {
    for (const nama of VARIABEL) delete process.env[nama];
    Object.assign(process.env, env);
    const peringatan = console.warn;
    console.warn = () => {};
    try {
      return susun({ command: 'build', mode: 'production' });
    } finally {
      console.warn = peringatan;
    }
  };

  it('define hanya memuat empat kunci tetap dan tidak memuat DSN, token, organisasi, atau proyek', () => {
    const konfigurasi = susunTanpaDsn({
      SENTRY_AUTH_TOKEN: TOKEN_UMPAN, SENTRY_ORG: 'organisasi-umpan', SENTRY_PROJECT: 'proyek-umpan', VITE_SENTRY_DSN: '', COMMIT_REF: 'abcdef1234567890',
    });
    assert.deepEqual(Object.keys(konfigurasi.define).sort(), [
      '__SENTRY_DEBUG__', '__SENTRY_TRACING__', 'import.meta.env.VITE_SENTRY_NYALA', 'import.meta.env.VITE_SENTRY_RELEASE',
    ]);
    const teks = JSON.stringify(konfigurasi.define);
    for (const rahasia of [TOKEN_UMPAN, 'organisasi-umpan', 'proyek-umpan', 'localhost.invalid']) assert.ok(!teks.includes(rahasia), rahasia);
    assert.equal(konfigurasi.define['import.meta.env.VITE_SENTRY_RELEASE'], JSON.stringify('abseninaja-web@0.1.0+abcdef123456'));
  });

  it('SENTRY_AUTH_TOKEN bukan variabel VITE_: Vite tidak mengeksposnya ke kode klien', () => {
    const konfigurasi = susunTanpaDsn({ SENTRY_AUTH_TOKEN: TOKEN_UMPAN });
    // `envPrefix` bawaan Vite adalah "VITE_"; mengubahnya (mis. menjadi "" atau "SENTRY_") akan membuka token ke bundel.
    assert.equal(konfigurasi.envPrefix, undefined);
  });

  it('token tanpa organisasi dan proyek: tanpa source map, tanpa plugin Sentry, DSN tetap tidak ikut', () => {
    const konfigurasi = susunTanpaDsn({ SENTRY_AUTH_TOKEN: TOKEN_UMPAN });
    assert.equal(konfigurasi.build.sourcemap, false);
    assert.deepEqual(
      konfigurasi.plugins.flat().filter((p) => /sentry/i.test(p?.name ?? '')).map((p) => p.name),
      [],
    );
    assert.equal(konfigurasi.define['import.meta.env.VITE_SENTRY_NYALA'], 'false');
  });

  it('tanpa token sama sekali: tanpa source map dan tanpa plugin Sentry', () => {
    const konfigurasi = susunTanpaDsn({});
    assert.equal(konfigurasi.build.sourcemap, false);
    assert.deepEqual(konfigurasi.plugins.flat().filter((p) => /sentry/i.test(p?.name ?? '')), []);
  });
});
