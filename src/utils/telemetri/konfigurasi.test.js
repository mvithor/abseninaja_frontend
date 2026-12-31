import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { bacaKonfigurasi, buatRilis, konfigurasiUnggahSumber } from './konfigurasi.js';

const DSN = 'https://publik@sentry.tiruan.test/1';
const RILIS = 'abseninaja-web@0.1.0+abcdef123456';

describe('bacaKonfigurasi', () => {
  it('DSN kosong, tidak ada, atau hanya spasi berarti mati', () => {
    for (const dsn of [undefined, '', '   ']) {
      assert.equal(bacaKonfigurasi({ VITE_SENTRY_DSN: dsn }), null);
    }
    assert.equal(bacaKonfigurasi({}), null);
    assert.equal(bacaKonfigurasi(undefined), null);
  });

  it('DSN yang bukan DSN berarti mati, bukan galat', () => {
    for (const dsn of ['bukan-url', 'http://sentry.tiruan.test/1', 'http://publik@sentry.tiruan.test/1', 'https://sentry.tiruan.test/1', 'https://publik@sentry.tiruan.test/', 'ftp://a@b/1']) {
      assert.equal(bacaKonfigurasi({ VITE_SENTRY_DSN: dsn }), null, dsn);
    }
  });

  it('mati pada uji otomatis walau DSN terisi', () => {
    assert.equal(bacaKonfigurasi({ VITE_SENTRY_DSN: DSN, MODE: 'test' }), null);
  });

  it('membawa DSN, environment dari variabel, dan release dari build', () => {
    assert.deepEqual(
      bacaKonfigurasi({ VITE_SENTRY_DSN: ` ${DSN} `, VITE_SENTRY_ENVIRONMENT: 'production', VITE_SENTRY_RELEASE: RILIS }),
      { dsn: DSN, lingkungan: 'production', rilis: RILIS },
    );
  });

  it('hanya menerima production, uji, atau development; selain itu build dianggap uji dan dev dianggap development', () => {
    const baca = (tambahan) => bacaKonfigurasi({ VITE_SENTRY_DSN: DSN, ...tambahan }).lingkungan;
    assert.equal(baca({ VITE_SENTRY_ENVIRONMENT: 'uji' }), 'uji');
    assert.equal(baca({ VITE_SENTRY_ENVIRONMENT: 'development' }), 'development');
    assert.equal(baca({ VITE_SENTRY_ENVIRONMENT: 'staging' }), 'uji');
    assert.equal(baca({}), 'uji');
    assert.equal(baca({ DEV: true }), 'development');
  });
});

describe('buatRilis', () => {
  it('memakai versi dan 12 karakter pertama komit', () => {
    assert.equal(buatRilis({ versi: '0.1.0', komit: 'abcdef1234567890abcdef1234567890abcdef12' }), RILIS);
  });

  it('komit kosong atau aneh menjadi "lokal"', () => {
    for (const komit of [undefined, '', 'main', 'COMMIT_REF', 'abc; rm']) {
      assert.equal(buatRilis({ versi: '0.1.0', komit }), 'abseninaja-web@0.1.0+lokal');
    }
  });
});

describe('konfigurasiUnggahSumber', () => {
  const lengkap = { SENTRY_AUTH_TOKEN: 'token-karangan', SENTRY_ORG: 'org-karangan', SENTRY_PROJECT: 'proyek-karangan' };

  it('tanpa token: mati tanpa peringatan (build seperti biasa)', () => {
    assert.deepEqual(konfigurasiUnggahSumber({ SENTRY_ORG: 'o', SENTRY_PROJECT: 'p' }), { aktif: false, peringatan: null });
    assert.deepEqual(konfigurasiUnggahSumber({ SENTRY_AUTH_TOKEN: '  ' }), { aktif: false, peringatan: null });
  });

  it('token ada tetapi organisasi atau proyek kosong: mati dengan peringatan yang menyebut nama variabel', () => {
    const hasil = konfigurasiUnggahSumber({ SENTRY_AUTH_TOKEN: 'token-karangan', SENTRY_ORG: 'o' });
    assert.equal(hasil.aktif, false);
    assert.match(hasil.peringatan, /SENTRY_PROJECT/);
    assert.doesNotMatch(hasil.peringatan, /token-karangan/);
  });

  it('lengkap: aktif dengan nilai dari lingkungan', () => {
    assert.deepEqual(konfigurasiUnggahSumber(lengkap), {
      aktif: true, token: 'token-karangan', organisasi: 'org-karangan', proyek: 'proyek-karangan', peringatan: null,
    });
  });
});
