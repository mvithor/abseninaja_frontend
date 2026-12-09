import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PESAN_DISARING, pesanKerangka } from './kerangkaPesan.js';
import {
  KODE_TIDAK_DIKENAL, saringBreadcrumb, saringEvent, saringJalurApi, saringPengguna,
} from './saring.js';

const UUID = '550e8400-e29b-41d4-a716-446655440000';
const ID_EVENT = '550e8400e29b41d4a716446655440000';
const KINI = Math.floor(Date.now() / 1000);
const BUNDEL = 'http://app.tiruan.test/assets/index-abc123.js';
const IZIN = {
  rute: new Set(['/siswa/:id', '/dashboard/admin-sekolah/siswa/edit/:id']),
  berkas: new Map([[BUNDEL, 'app:///assets/index-abc123.js']]),
  kode: new Set(['PENYIMPANAN_GAGAL']),
  rilis: 'abseninaja-web@0.1.0+lokal',
  lingkungan: 'uji',
};

// [pesan masukan, kerangka tetap yang keluar]. Setiap slot yang berubah-ubah sudah diganti penanda.
const KERANGKA = [
  ["Cannot read properties of undefined (reading 'nama')", "Cannot read properties of undefined (reading '[nama]')"],
  ["Cannot read properties of null (reading 'nis_20249917')", "Cannot read properties of null (reading '[nama]')"],
  ["Cannot read property 'budi' of undefined", "Cannot read properties of undefined (reading '[nama]')"],
  ["Cannot set properties of undefined (setting 'budi')", "Cannot set properties of undefined (setting '[nama]')"],
  ['a.ZulaikhaUmpanwati is not a function', '[ekspresi] is not a function'],
  ['budi_santoso is not defined', '[nama] is not defined'],
  ['items is not iterable', '[ekspresi] is not iterable'],
  ['object null is not iterable (cannot read property Symbol(Symbol.iterator))', '[ekspresi] is not iterable'],
  ['Budi is not a constructor', '[ekspresi] is not a constructor'],
  ['murid.budi is undefined', '[ekspresi] is undefined'],
  ["Cannot access 'budi' before initialization", "Cannot access '[nama]' before initialization"],
  ["undefined is not an object (evaluating 'murid.Budi')", "undefined is not an object (evaluating '[ekspresi]')"],
  ['can\'t access property "budi", murid is undefined', 'can\'t access property "[nama]", [ekspresi] is undefined'],
  [
    "Cannot destructure property 'budi' of 'data.budi' as it is undefined.",
    "Cannot destructure property '[nama]' of '[ekspresi]' as it is undefined.",
  ],
  ["Failed to execute 'ZulaikhaUmpanwati' on '081299887766': bad", "Failed to execute '[metode]' on '[antarmuka]'"],
  ['Minified React error #310; visit https://react.dev/errors/310?args[]=Budi for the full message.', 'Minified React error #310'],
  ['Minified React error #31; visit https://react.dev/errors/31?args[]=Budi', 'Minified React error #31'],
  ['Minified React error #9988; Budi', 'Minified React error #[nomor]'],
  ['Failed to fetch dynamically imported module: https://abseninaja.com/assets/A-1.js', 'Failed to fetch dynamically imported module'],
  ['Unable to preload CSS for /assets/budi.css', 'Unable to preload CSS'],
  ['Loading chunk budi failed', 'Loading chunk failed'],
  ['Unexpected token \'B\', "Budi Santoso" is not valid JSON', 'JSON tidak sah'],
  ['Objects are not valid as a React child (found: object with keys {Budi}).', 'Objects are not valid as a React child'],
  ['Request failed with status code 500', 'Request failed with status code [status]'],
  ["Failed to construct 'URL': Invalid URL", 'Invalid URL'],
  ['Maximum call stack size exceeded', 'Maximum call stack size exceeded'],
  ['Assignment to constant variable.', 'Assignment to constant variable.'],
  ['Invalid time value', 'Invalid time value'],
  ['Failed to fetch', 'Failed to fetch'],
];

describe('pesanKerangka (hanya teks tetap yang keluar)', () => {
  for (const [masukan, keluaran] of KERANGKA) {
    it(`${masukan} → ${keluaran}`, () => assert.equal(pesanKerangka(masukan), keluaran));
  }

  it('mengganti pesan bebas seluruhnya', () => {
    for (const pesan of [
      'Murid Budi Santoso sudah terdaftar',
      'sandi Kucing-Terbang salah',
      'PIN 847291 salah',
      'Catatan: sakit demam berdarah',
      'Invalid time value budi',
      '',
      undefined,
      { nama: 'Budi' },
    ]) {
      assert.equal(pesanKerangka(pesan), PESAN_DISARING, String(pesan));
    }
  });
});

describe('saringJalurApi', () => {
  it('mengganti setiap segmen tak dikenal menjadi :id dan membuang query serta host', () => {
    assert.equal(saringJalurApi(`/api/v1/admin-sekolah/siswa/${UUID}?nama=Budi`), '/api/v1/admin-sekolah/siswa/:id');
    assert.equal(saringJalurApi('http://api.tiruan.test/api/v1/admin-sekolah/siswa/123#x'), '/api/v1/admin-sekolah/siswa/:id');
    assert.equal(saringJalurApi('/api/v1/admin-sekolah/kategori-pegawai/7/subkategori/budi'), '/api/v1/admin-sekolah/kategori-pegawai/:id/subkategori/:id');
  });

  it('rute versi aplikasi tetap terbaca sampai nama platformnya', () => {
    assert.equal(saringJalurApi('/api/v1/super-admin/versi-aplikasi'), '/api/v1/super-admin/versi-aplikasi');
    for (const platform of ['android', 'ios']) {
      assert.equal(
        saringJalurApi(`/api/v1/super-admin/versi-aplikasi/${platform}`),
        `/api/v1/super-admin/versi-aplikasi/${platform}`,
      );
    }
  });

  it('token aktivasi selalu menjadi :token', () => {
    assert.equal(saringJalurApi('/api/v1/aktivasi/siswa'), '/api/v1/aktivasi/:token');
    assert.equal(saringJalurApi('/api/v1/aktivasi/abc.def%2B1'), '/api/v1/aktivasi/:token');
  });

  it('alamat di luar API aplikasi tidak dikirim', () => {
    assert.equal(saringJalurApi('https://res.cloudinary.com/demo/image/s--Ab12--/a.pdf'), '[luar]');
    assert.equal(saringJalurApi('https://api.cloudinary.com/v1_1/demo/upload?signature=abc'), '[luar]');
    assert.equal(saringJalurApi(undefined), '[luar]');
  });

  it('idempoten', () => {
    const sekali = saringJalurApi('/api/v1/aktivasi/xyz');
    assert.equal(saringJalurApi(sekali), sekali);
  });
});

describe('saringPengguna', () => {
  it('hanya id, peran, dan sekolah_id', () => {
    assert.deepEqual(
      saringPengguna({ id: UUID, peran: 'admin sekolah', sekolah_id: 7, name: 'Budi', email: 'a@b.id', ip_address: '1.2.3.4' }),
      { id: UUID, peran: 'admin sekolah', sekolah_id: 7 },
    );
  });

  it('batas id angka sama dengan id teks: paling banyak 9 digit', () => {
    assert.deepEqual(saringPengguna({ id: 999999999, sekolah_id: '999999999' }), { id: 999999999, sekolah_id: '999999999' });
    for (const panjang of [1000000000, 1234567890, 9876543210, '1000000000']) {
      assert.equal(saringPengguna({ id: panjang }), undefined, String(panjang));
      assert.deepEqual(saringPengguna({ id: 1, sekolah_id: panjang }), { id: 1 }, String(panjang));
    }
  });

  it('membuang nilai yang bentuknya bukan id atau peran', () => {
    assert.deepEqual(saringPengguna({ id: 12, peran: 'Budi', sekolah_id: '0091234567891' }), { id: 12 });
    assert.equal(saringPengguna({ id: 'budi@contoh.id', peran: 'siswa' }), undefined);
    assert.equal(saringPengguna(null), undefined);
  });
});

describe('saringBreadcrumb', () => {
  it('hanya rute dan panggilan API (metode, pola jalur, status)', () => {
    assert.deepEqual(
      saringBreadcrumb({ category: 'navigation', timestamp: KINI, message: 'Budi', data: { to: '/dashboard/admin-sekolah/siswa/edit/:id', from: '/aktivasi/abc123' } }, IZIN),
      { category: 'navigation', timestamp: KINI, data: { to: '/dashboard/admin-sekolah/siswa/edit/:id' } },
    );
    assert.deepEqual(
      saringBreadcrumb({ category: 'api', data: { method: 'post', path: `/api/v1/admin-sekolah/siswa/${UUID}?q=Budi`, status_code: 500, body: 'Budi' } }),
      { category: 'api', data: { method: 'POST', path: '/api/v1/admin-sekolah/siswa/:id', status_code: 500 } },
    );
  });

  it('membuang jenis lain, termasuk console, DOM, fetch, dan xhr', () => {
    for (const category of ['console', 'ui.click', 'ui.input', 'fetch', 'xhr', 'sentry.event', undefined]) {
      assert.equal(saringBreadcrumb({ category, message: 'x', data: { url: 'https://a/b' } }), null, String(category));
    }
  });

  it('rute di luar daftar pola aplikasi dibuang, walau bentuknya seperti pola', () => {
    for (const to of ['/siswa/12345', '/siswa?q=Budi', '/siswa/budi', '/budi_santoso']) {
      assert.equal(saringBreadcrumb({ category: 'navigation', data: { to } }, IZIN), null, to);
    }
    assert.equal(saringBreadcrumb({ category: 'navigation', data: { to: '/siswa/:id' } }), null);
  });

  it('waktu dan status yang di luar rentang dibuang', () => {
    for (const angka of [20249917, 1929610657, 3201998877, -1, 1.5e12]) {
      assert.deepEqual(
        saringBreadcrumb({ category: 'api', timestamp: angka, data: { method: 'GET', path: '/api/v1/konteks', status_code: angka } }),
        { category: 'api', data: { method: 'GET', path: '/api/v1/konteks' } },
        String(angka),
      );
    }
  });
});

describe('saringEvent menyusun ulang dari daftar izin', () => {
  const mentah = () => ({
    event_id: ID_EVENT,
    timestamp: KINI,
    level: 'error',
    environment: 'uji',
    release: 'abseninaja-web@0.1.0+lokal',
    message: 'Budi',
    transaction: '/aktivasi/abc',
    server_name: 'laptop-budi',
    logger: 'Budi',
    extra: { sandi: 'x' },
    contexts: { catatan: { isi: 'x' } },
    tags: { nama: 'Budi' },
    user: { email: 'a@b.id', ip_address: '1.2.3.4' },
    request: { url: 'https://abseninaja.com/aktivasi/abc', headers: { Authorization: 'x' } },
    fingerprint: ['Budi'],
    modules: { a: 'b' },
    sdkProcessingMetadata: { normalizedRequest: {} },
    breadcrumbs: [{ category: 'console', message: 'Budi' }],
    exception: {
      values: [{
        type: 'NamaBudi',
        value: 'Budi gagal',
        module: 'Budi',
        mechanism: { type: 'generic', handled: false, data: { x: 'Budi' } },
        stacktrace: {
          frames: [
            { filename: `${BUNDEL}?v=Budi`, function: 'simpanData', lineno: 1, colno: 2, in_app: true, vars: { sandi: 'x' }, context_line: 'Budi', abs_path: 'http://x/Budi' },
            { filename: 'https://res.cloudinary.com/demo/s--Ab12--/budi.js', function: 'Budi Santoso', lineno: 3 },
            { filename: 'http://jahat.tiruan.test/assets/index-abc123.js', lineno: 4 },
            { function: 'eyJhbGciOiJIUzI1NiJ9.eyJ1bXBhbiI6MX0.tandaUmpanKarangan', lineno: 5 },
          ],
        },
      }],
    },
    debug_meta: { images: [
      { type: 'sourcemap', code_file: `${BUNDEL}?v=Budi`, debug_id: UUID },
      { type: 'sourcemap', code_file: 'http://x/Budi', debug_id: 'Budi' },
    ] },
  });

  it('hanya medan yang diizinkan yang keluar', () => {
    assert.deepEqual(saringEvent(mentah(), { konteks: {} }, IZIN), {
      event_id: ID_EVENT,
      timestamp: KINI,
      platform: 'javascript',
      level: 'error',
      environment: 'uji',
      release: 'abseninaja-web@0.1.0+lokal',
      exception: {
        values: [{
          type: 'Error',
          value: PESAN_DISARING,
          mechanism: { type: 'generic', handled: false },
          stacktrace: {
            frames: [{ filename: 'app:///assets/index-abc123.js', lineno: 1, colno: 2, in_app: true }],
          },
        }],
      },
      debug_meta: { images: [{ type: 'sourcemap', code_file: 'app:///assets/index-abc123.js', debug_id: UUID }] },
    });
  });

  it('pengguna, rute, dan breadcrumb datang dari konteks aplikasi yang disaring ulang', () => {
    const hasil = saringEvent(
      { ...mentah(), breadcrumbs: [{ category: 'navigation', data: { to: '/siswa/:id' } }, { category: 'console', message: 'x' }] },
      { konteks: { pengguna: { id: 4, peran: 'pegawai', sekolah_id: 9, name: 'Budi' }, rute: '/siswa/:id' } },
      IZIN,
    );
    assert.deepEqual(hasil.user, { id: 4, peran: 'pegawai', sekolah_id: 9 });
    assert.equal(hasil.transaction, '/siswa/:id');
    assert.deepEqual(hasil.tags, { rute: '/siswa/:id' });
    assert.deepEqual(hasil.breadcrumbs, [{ category: 'navigation', data: { to: '/siswa/:id' } }]);
  });

  it('release diambil dari konfigurasi, bukan dari event; mekanisme asing dibuang', () => {
    const hasil = saringEvent(
      { release: 'abseninaja-web@9.9.9+abcdef1', exception: { values: [{ mechanism: { type: 'budi_santoso', handled: true } }] } },
      {},
      IZIN,
    );
    assert.equal(hasil.release, 'abseninaja-web@0.1.0+lokal');
    assert.equal(hasil.exception.values[0].mechanism, undefined);
  });

  it('environment diambil dari konfigurasi (izin.lingkungan), bukan dari event; nilai di luar daftar dibuang', () => {
    // Event membawa environment lain, bahkan yang ada di daftar tertutup: yang keluar tetap milik konfigurasi.
    for (const dariEvent of ['production', 'development', 'uji', 'Budi Santoso', '', undefined, 7, { nama: 'Budi' }]) {
      assert.equal(saringEvent({ environment: dariEvent }, {}, { ...IZIN, lingkungan: 'production' }).environment, 'production', String(dariEvent));
    }
    assert.equal(saringEvent({ environment: 'production' }, {}, { ...IZIN, lingkungan: 'development' }).environment, 'development');
    // Konfigurasi di luar daftar tertutup, atau tidak ada: medan dibuang walau event membawa nilai yang sah.
    for (const izin of [{ ...IZIN, lingkungan: 'Budi Santoso' }, { ...IZIN, lingkungan: undefined }, { ...IZIN, lingkungan: '' }, { rute: IZIN.rute }, undefined]) {
      assert.equal(saringEvent({ environment: 'uji' }, {}, izin).environment, undefined, JSON.stringify(izin?.lingkungan));
    }
  });

  it('galat API disusun dari metode, pola jalur, status, dan kode', () => {
    const hasil = saringEvent(
      { exception: { values: [{ type: 'GalatApi', value: 'apa pun' }] } },
      { api: { metode: 'put', jalur: `/api/v1/admin-sekolah/siswa/${UUID}`, status: 500, kode: 'PENYIMPANAN_GAGAL', msg: 'Budi' } },
      IZIN,
    );
    assert.equal(hasil.exception.values[0].type, 'GalatApi');
    assert.equal(hasil.exception.values[0].value, 'PUT /api/v1/admin-sekolah/siswa/:id menjawab 500');
    assert.deepEqual(hasil.tags, { metode: 'PUT', jalur: '/api/v1/admin-sekolah/siswa/:id', status_http: 500, kode_galat: 'PENYIMPANAN_GAGAL' });
    assert.deepEqual(hasil.fingerprint, ['galat-api', 'PUT', '/api/v1/admin-sekolah/siswa/:id', '500']);
  });

  it('kode galat tak terdaftar menjadi penanda tetap; environment, release, dan id asing dibuang', () => {
    const hasil = saringEvent(
      { environment: 'Budi', release: 'abseninaja-web@0.1.0+budi', event_id: 'a'.repeat(32), level: 'Budi' },
      { api: { metode: 'GET', jalur: '/api/v1/konteks', status: 500, kode: 'BUDI_SANTOSO' } },
    );
    assert.equal(hasil.tags.kode_galat, KODE_TIDAK_DIKENAL);
    assert.equal(hasil.environment, undefined);
    assert.equal(hasil.release, undefined);
    assert.equal(hasil.event_id, undefined);
    assert.equal(hasil.level, 'error');
  });
});
