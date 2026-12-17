// Gerbang waktu-build harus sama dengan gerbang waktu-jalan: bila Sentry mati saat aplikasi berjalan, SDK dan
// daftar potongan tidak ikut dibundel. Yang diuji `vite.config.js` yang sesungguhnya.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import susun from '../../../vite.config.js';

const DSN = 'https://publik@sentry.tiruan.test/1';
const DSN_TIRUAN = 'https://kunci@localhost.invalid/1';
const TOKEN_UMPAN = 'sntrys_TokenUnggahUmpanKarangan7788';
const VARIABEL = [
  'VITE_SENTRY_DSN', 'VITE_SENTRY_ENVIRONMENT', 'VITE_SENTRY_RELEASE', 'SENTRY_AUTH_TOKEN', 'SENTRY_ORG', 'SENTRY_PROJECT', 'COMMIT_REF',
  'VITE_SENTRY_TRACES_SAMPLE_RATE',
];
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

describe('vite build dan pelacakan kinerja', () => {
  const tracing = (dsn, laju) => {
    process.env.VITE_SENTRY_DSN = dsn;
    process.env.VITE_SENTRY_TRACES_SAMPLE_RATE = laju;
    return susun({ command: 'build', mode: 'production' }).define.__SENTRY_TRACING__;
  };

  it('kode tracing SDK hanya ikut bila DSN sah dan laju di atas 0 sampai 1', () => {
    for (const laju of ['0.2', '1', '.5']) assert.equal(tracing(DSN, laju), true, laju);
    for (const laju of ['', '0', '0.0', '1.5', '-0.2', 'abc', '20%', '1e-1', '0,2']) assert.equal(tracing(DSN, laju), false, laju);
    assert.equal(tracing('', '1'), false);
  });
});

describe('build tidak menanam rahasia ke bundel', () => {
  // `loadEnv` Vite membaca berkas `.env`, `.env.local`, `.env.production`, dan `.env.production.local` dari disk, lalu
  // hanya menimpa kunci yang ADA di `process.env`. Menghapus kunci tidak cukup: berkas `.env*` lokal pengembang yang
  // berisi `VITE_SENTRY_DSN` masuk lewat jalur itu. Karena itu kunci `VITE_SENTRY_*` diisi string kosong (kunci tetap
  // ada, nilainya mengalahkan berkas), baru kemudian diisi sesuai skenario. Tanpa DSN kecuali `env` menyebutnya.
  const susunTanpaDsn = (env) => {
    for (const nama of VARIABEL) delete process.env[nama];
    for (const nama of ['VITE_SENTRY_DSN', 'VITE_SENTRY_ENVIRONMENT', 'VITE_SENTRY_RELEASE', 'VITE_SENTRY_TRACES_SAMPLE_RATE']) process.env[nama] = '';
    Object.assign(process.env, env);
    const peringatan = console.warn;
    console.warn = () => {};
    try {
      return susun({ command: 'build', mode: 'production' });
    } finally {
      console.warn = peringatan;
    }
  };
  const KUNCI_DEFINE = [
    '__SENTRY_DEBUG__', '__SENTRY_TRACING__', 'import.meta.env.VITE_SENTRY_NYALA', 'import.meta.env.VITE_SENTRY_RELEASE',
  ];
  const lengkap = { SENTRY_AUTH_TOKEN: TOKEN_UMPAN, SENTRY_ORG: 'organisasi-umpan', SENTRY_PROJECT: 'proyek-umpan', COMMIT_REF: 'abcdef1234567890' };

  it('define hanya memuat empat kunci tetap dan tidak memuat token, organisasi, atau proyek (tanpa DSN)', () => {
    const konfigurasi = susunTanpaDsn({ ...lengkap, VITE_SENTRY_DSN: '' });
    assert.deepEqual(Object.keys(konfigurasi.define).sort(), KUNCI_DEFINE);
    const teks = JSON.stringify(konfigurasi.define);
    for (const rahasia of [TOKEN_UMPAN, 'organisasi-umpan', 'proyek-umpan']) assert.ok(!teks.includes(rahasia), rahasia);
    assert.equal(konfigurasi.define['import.meta.env.VITE_SENTRY_RELEASE'], JSON.stringify('abseninaja-web@0.1.0+abcdef123456'));
    assert.equal(konfigurasi.define['import.meta.env.VITE_SENTRY_NYALA'], 'false');
  });

  it('DSN terisi: Sentry menyala, tetapi string DSN, kuncinya, dan hostnya tidak ada di define', () => {
    const konfigurasi = susunTanpaDsn({ ...lengkap, VITE_SENTRY_DSN: DSN_TIRUAN });
    // Kendali: DSN benar-benar terbaca (gerbang menyala), jadi ketiadaan di `define` bukan karena DSN kosong.
    assert.equal(konfigurasi.define['import.meta.env.VITE_SENTRY_NYALA'], 'true');
    assert.equal(konfigurasi.plugins.some((p) => p?.name === 'abseninaja-daftar-bundel'), true);
    assert.deepEqual(Object.keys(konfigurasi.define).sort(), KUNCI_DEFINE);
    const teks = JSON.stringify(konfigurasi.define);
    for (const rahasia of [DSN_TIRUAN, 'localhost.invalid', 'kunci@', TOKEN_UMPAN, 'organisasi-umpan', 'proyek-umpan']) {
      assert.ok(!teks.includes(rahasia), rahasia);
    }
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
