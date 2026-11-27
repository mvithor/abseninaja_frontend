import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  PESAN_DISARING, saringBreadcrumb, saringEvent, saringJalurApi, saringPengguna, saringPesan, saringTeks,
} from './saring.js';

const UUID = '550e8400-e29b-41d4-a716-446655440000';
const BUNDEL = 'http://app.tiruan.test/assets/index-abc123.js';
const IZIN = { berkas: new Map([[BUNDEL, 'app:///assets/index-abc123.js']]) };

describe('saringTeks', () => {
  const kasus = [
    ['email', 'kirim ke budi.santoso@contoh.sch.id gagal', 'budi.santoso'],
    ['telepon +62', 'hubungi +62 812-3456-7890 segera', '3456'],
    ['telepon 08', 'nomor 081234567890 salah', '81234567890'],
    ['NIS', 'NIS 20241234 ganda', '20241234'],
    ['NISN', 'NISN 0091234567 ganda', '0091234567'],
    ['NIK berspasi', 'NIK 3201 2345 6789 0001 ganda', '6789'],
    ['JWT', 'token eyJhbGciOiJIUzI1NiJ9.eyJ1c2VySWQiOjF9.tandaTanganKarangan123 ditolak', 'eyJ'],
    ['Bearer', 'Authorization: Bearer rahasiaSekali123 ditolak', 'rahasiaSekali123'],
    ['token panjang', 'kode 9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c dipakai', '9f8a7b6c'],
    ['URL aktivasi', 'gagal membuka https://abseninaja.com/aktivasi/Tok3nAktivasiKarangan', 'Tok3nAktivasiKarangan'],
    ['jalur aktivasi', 'rute /aktivasi/Tok3nAktivasiKarangan tidak ada', 'Tok3nAktivasiKarangan'],
    ['Cloudinary bertanda', 'unduh https://res.cloudinary.com/demo/image/authenticated/s--Ab12Cd34--/v1/rapor/budi.pdf gagal', 'Ab12Cd34'],
    ['query tanpa host', 'GET /cari?nama=Budi&nis=1 gagal', 'nama=Budi'],
  ];
  for (const [nama, masukan, rahasia] of kasus) {
    it(`membuang ${nama}`, () => {
      assert.ok(masukan.includes(rahasia));
      assert.ok(!saringTeks(masukan).includes(rahasia), saringTeks(masukan));
    });
  }

  it('membiarkan teks teknis biasa dan memotong yang terlalu panjang', () => {
    assert.equal(saringTeks('x is not a function'), 'x is not a function');
    assert.ok(saringTeks('a '.repeat(2000)).length <= 300);
    assert.equal(saringTeks(undefined), '');
  });
});

describe('saringPesan (hanya bentuk pesan yang dikenal)', () => {
  const tetap = [
    "Cannot read properties of undefined (reading 'nama')",
    "Cannot read properties of null (reading 'map')",
    'data.map is not a function',
    'nilaiAwal is not defined',
    'items is not iterable',
    "Cannot access 'daftar' before initialization",
    'Maximum call stack size exceeded',
    "undefined is not an object (evaluating 'a.b.c')",
    'Invalid time value',
  ];
  for (const pesan of tetap) {
    it(`mempertahankan: ${pesan}`, () => assert.equal(saringPesan(pesan), pesan));
  }

  it('memangkas ekor berisi data pada pesan pustaka', () => {
    assert.equal(
      saringPesan('Minified React error #310; visit https://react.dev/errors/310?args[]=Budi for the full message.'),
      'Minified React error #310',
    );
    assert.equal(
      saringPesan('Failed to fetch dynamically imported module: https://abseninaja.com/assets/A-1.js'),
      'Failed to fetch dynamically imported module',
    );
    assert.equal(saringPesan('Unexpected token \'B\', "Budi Santoso" is not valid JSON'), 'JSON tidak sah');
    assert.equal(
      saringPesan('Objects are not valid as a React child (found: object with keys {Budi}).'),
      'Objects are not valid as a React child',
    );
  });

  it('mengganti pesan bebas, karena nama, sandi, dan catatan tidak dapat dikenali dengan pola', () => {
    for (const pesan of [
      'Murid Budi Santoso sudah terdaftar',
      'sandi Kucing-Terbang salah',
      'Catatan: sakit demam berdarah',
      "Cannot read properties of undefined (reading 'Budi Santoso')",
      "Cannot read properties of undefined (reading 'Budiman')",
      'Budiman is not defined',
      '',
      undefined,
      { nama: 'Budi' },
    ]) {
      assert.equal(saringPesan(pesan), PESAN_DISARING, String(pesan));
    }
  });
});

describe('saringJalurApi', () => {
  it('mengganti setiap segmen tak dikenal menjadi :id dan membuang query serta host', () => {
    assert.equal(saringJalurApi(`/api/v1/admin-sekolah/siswa/${UUID}?nama=Budi`), '/api/v1/admin-sekolah/siswa/:id');
    assert.equal(saringJalurApi('http://api.tiruan.test/api/v1/admin-sekolah/siswa/123#x'), '/api/v1/admin-sekolah/siswa/:id');
    assert.equal(saringJalurApi('/api/v1/admin-sekolah/kategori-pegawai/7/subkategori/budi'), '/api/v1/admin-sekolah/kategori-pegawai/:id/subkategori/:id');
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
      saringBreadcrumb({ category: 'navigation', timestamp: 5, message: 'Budi', data: { to: '/dashboard/admin-sekolah/siswa/edit/:id', from: '/aktivasi/abc123' } }),
      { category: 'navigation', timestamp: 5, data: { to: '/dashboard/admin-sekolah/siswa/edit/:id' } },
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

  it('rute yang masih berisi angka atau karakter aneh dibuang', () => {
    assert.equal(saringBreadcrumb({ category: 'navigation', data: { to: '/siswa/12345' } }), null);
    assert.equal(saringBreadcrumb({ category: 'navigation', data: { to: '/siswa?q=Budi' } }), null);
  });
});

describe('saringEvent menyusun ulang dari daftar izin', () => {
  const mentah = () => ({
    event_id: 'a'.repeat(32),
    timestamp: 10,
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
      event_id: 'a'.repeat(32),
      timestamp: 10,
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
    );
    assert.deepEqual(hasil.user, { id: 4, peran: 'pegawai', sekolah_id: 9 });
    assert.equal(hasil.transaction, '/siswa/:id');
    assert.deepEqual(hasil.tags, { rute: '/siswa/:id' });
    assert.deepEqual(hasil.breadcrumbs, [{ category: 'navigation', data: { to: '/siswa/:id' } }]);
  });

  it('galat API disusun dari metode, pola jalur, status, dan kode', () => {
    const hasil = saringEvent(
      { exception: { values: [{ type: 'GalatApi', value: 'apa pun' }] } },
      { api: { metode: 'put', jalur: `/api/v1/admin-sekolah/siswa/${UUID}`, status: 500, kode: 'GAGAL_SIMPAN', msg: 'Budi' } },
    );
    assert.equal(hasil.exception.values[0].type, 'GalatApi');
    assert.equal(hasil.exception.values[0].value, 'PUT /api/v1/admin-sekolah/siswa/:id menjawab 500');
    assert.deepEqual(hasil.tags, { metode: 'PUT', jalur: '/api/v1/admin-sekolah/siswa/:id', status_http: 500, kode_galat: 'GAGAL_SIMPAN' });
    assert.deepEqual(hasil.fingerprint, ['galat-api', 'PUT', '/api/v1/admin-sekolah/siswa/:id', '500']);
  });

  it('kode galat yang bukan kode dibuang; environment dan release asing dibuang', () => {
    const hasil = saringEvent(
      { environment: 'Budi', release: 'Budi', event_id: 'Budi', level: 'Budi' },
      { api: { metode: 'GET', jalur: '/api/v1/konteks', status: 500, kode: 'Budi Santoso' } },
    );
    assert.equal(hasil.tags.kode_galat, undefined);
    assert.equal(hasil.environment, undefined);
    assert.equal(hasil.release, undefined);
    assert.equal(hasil.event_id, undefined);
    assert.equal(hasil.level, 'error');
  });
});
