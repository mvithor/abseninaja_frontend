// Uji umpan luring: SDK Sentry asli, transport palsu. Umpan (contoh bocor dari review dan data acak karangan)
// dipasang pada SETIAP medan yang dapat diisi saat berjalan, lalu seluruh amplop terserialisasi diperiksa.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Sentry from '@sentry/react';
import { buatTelemetri, sambungkanAplikasi } from './telemetri.js';
import { pasangKlien } from './klienSentry.js';

const ASAL = 'http://app.tiruan.test';
const BUNDEL = `${ASAL}/assets/index-AbCd1234.js`;

// Pembangkit acak berbenih tetap, supaya kegagalan dapat diulang.
let benih = 20261127;
const acak = (batas) => {
  benih = (benih * 48271) % 2147483647;
  return benih % batas;
};
const huruf = (n) => Array.from({ length: n }, () => 'abcdefghijklmnopqrstuvwxyz'[acak(26)]).join('');
const angka = (n) => String(1 + acak(8)) + Array.from({ length: n - 1 }, () => String(acak(10))).join('');
const kapital = (s) => s[0].toUpperCase() + s.slice(1);

const rahasia = new Set();
const catat = (nilai) => {
  rahasia.add(String(nilai));
  return nilai;
};
// Setiap panggilan menghasilkan nilai baru: nama tanpa spasi, huruf kecil, ber-garis bawah, angka menempel.
const BENTUK = [
  () => huruf(11),
  () => `${kapital(huruf(8))}${kapital(huruf(8))}`,
  () => `${huruf(7)}_${huruf(7)}`,
  () => `${huruf(4)}_${angka(8)}`,
  () => `${huruf(3)}${angka(16)}`,
  () => `${huruf(6)}${angka(6)}`,
  () => angka(12),
];
let giliran = 0;
const umpan = () => catat(BENTUK[giliran++ % BENTUK.length]());
const umpanBesar = () => catat(`${huruf(8)}_${huruf(8)}`.toUpperCase());
// Angka panjang (NISN, telepon, NIK) untuk medan yang bertipe angka.
const umpanAngka = () => Number(catat(angka([10, 12, 15][giliran++ % 3])));

// Contoh bocor persis dari laporan review G3-B.
const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJ1bXBhbiI6MX0.tandaUmpanKarangan';
const CONTOH_PESAN = [
  'a.ZulaikhaUmpanwati is not a function',
  "Cannot read properties of undefined (reading 'nis_20249917')",
  "undefined is not an object (evaluating 'murid.ZulaikhaUmpanwati.RahasiaKucing')",
  "Cannot read properties of undefined (reading 'nik3201998877665544')",
  "Cannot read properties of undefined (reading 'hp081299887766')",
  "Cannot read properties of undefined (reading 'pin_847291')",
  'PIN 847291 salah',
  "Cannot read properties of undefined (reading 'zulaikha_umpanwati')",
  'budi_santoso is not defined',
  "Failed to execute 'ZulaikhaUmpanwati' on '081299887766': bad",
];
const CONTOH_FUNGSI = [
  'Object.ZulaikhaUmpanwati', JWT, '3201998877665544', 'ZulaikhaUmpanwati', '/aktivasi/Tok3nUmpan77?cari',
];
[
  'ZulaikhaUmpanwati', 'RahasiaKucing', '20249917', '3201998877665544', '081299887766', '847291', 'zulaikha_umpanwati',
  'budi_santoso', JWT, 'Tok3nUmpan77', 's--Ab12--',
].forEach(catat);

// Setiap slot dinamis dari bentuk pesan yang dikenal.
const SLOT_PESAN = [
  (u) => `Cannot read properties of undefined (reading '${u}')`,
  (u) => `Cannot read properties of null (reading '${u}')`,
  (u) => `Cannot set properties of undefined (setting '${u}')`,
  (u) => `${u} is not a function`,
  (u) => `data.${u} is not a function`,
  (u) => `${u} is not defined`,
  (u) => `${u} is not iterable`,
  (u) => `${u} is not a constructor`,
  (u) => `${u} is not an object`,
  (u) => `${u} is undefined`,
  (u) => `Cannot access '${u}' before initialization`,
  (u) => `undefined is not an object (evaluating '${u}.${u}')`,
  (u) => `null is not an object (evaluating '${u}')`,
  (u) => `can't access property "${u}", ${u} is undefined`,
  (u) => `Cannot destructure property '${u}' of '${u}' as it is undefined.`,
  (u) => `Failed to execute '${u}' on '${u}': ${u}`,
  (u) => `Failed to fetch dynamically imported module: ${ASAL}/assets/${u}.js`,
  (u) => `Unable to preload CSS for /assets/${u}.css`,
  (u) => `Loading chunk ${u} failed`,
  (u) => `Minified React error #310; visit https://react.dev/errors/310?args[]=${u}`,
  (u) => `Minified React error #${u.replace(/\D/g, '') || '9999'}; ${u}`,
  (u) => `Objects are not valid as a React child (found: object with keys {${u}}).`,
  (u) => `Maximum update depth exceeded ${u}`,
  (u) => `Too many re-renders ${u}`,
  (u) => `Unexpected token '${u}', "${u}" is not valid JSON`,
  (u) => `Invalid hook call ${u}`,
  (u) => `Invalid URL ${u}`,
  (u) => `Request failed with status code ${u}`,
  (u) => u,
];

const amplop = [];
const fetchAsli = globalThis.fetch;
const transportPalsu = () => ({
  send: async (isi) => { amplop.push(isi); return { statusCode: 200 }; },
  flush: async () => true,
});

let ruteSekarang = '/siswa/:id';
let sesi = { isLoggedIn: true, userId: 41, role: 'pegawai', accessToken: 'a' };
const pelanggan = [];
const store = { getState: () => ({ user: sesi }), subscribe: (fn) => pelanggan.push(fn) };
const pencegat = [];
const klienHttp = { interceptors: { response: { use: (...a) => pencegat.push(a) } } };
let telemetri;

before(async () => {
  globalThis.fetch = async () => { throw new Error('uji ini tidak boleh memakai jaringan'); };
  telemetri = buatTelemetri({
    konfigurasi: { dsn: 'https://publik@sentry.tiruan.test/1', lingkungan: 'uji', rilis: 'abseninaja-web@0.1.0+abcdef123456' },
    muatKlien: async () => ({ pasangKlien: (opsi) => pasangKlien({ ...opsi, transport: transportPalsu }) }),
    peramban: { alamat: () => '/x', daring: () => true },
  });
  sambungkanAplikasi({
    telemetri,
    target: new EventTarget(),
    store,
    klienHttp,
    cocokkanRute: () => ruteSekarang,
    daftarRute: new Set(['/siswa/:id']),
    berkas: new Map([[BUNDEL, 'app:///assets/index-AbCd1234.js']]),
    dekode: () => ({ sekolahId: 31 }),
  });
  await telemetri.siap();

  const tangkap = async (galat) => {
    telemetri.tangkap(galat);
    await Sentry.flush(2000);
  };

  // 1. Pesan: contoh review dan umpan acak pada setiap slot.
  for (const pesan of CONTOH_PESAN) await tangkap(new TypeError(pesan));
  for (const bentuk of SLOT_PESAN) {
    for (let i = 0; i < BENTUK.length; i += 1) await tangkap(new TypeError(bentuk(umpan())));
  }

  // 2. Tumpukan: nama fungsi dan nama berkas, dari bundel sendiri maupun sumber lain.
  for (const fungsi of [...CONTOH_FUNGSI, ...Array.from({ length: 14 }, umpan)]) {
    const galat = new Error('x is not a function');
    galat.name = umpan();
    galat.stack = [
      `${galat.name}: ${galat.message}`,
      `    at ${fungsi} (${BUNDEL}:12:345)`,
      `    at async ${fungsi} (${BUNDEL}?${umpan()}#${umpan()}:13:6)`,
      `    at ${fungsi} (https://res.cloudinary.com/demo/s--Ab12--/x.js:1:2)`,
      `    at ${fungsi} (${ASAL}/assets/${umpan()}-AbCd1234.js:1:2)`,
      `    at ${fungsi} (${ASAL}/src/${umpan()}.jsx:1:2)`,
      `    at ${fungsi} (https://${huruf(9)}.tiruan.test/assets/${umpan()}.js:1:2)`,
      `    at ${fungsi} (chrome-extension://abc/assets/${umpan()}.js:1:2)`,
      `    at ${fungsi} (${umpan()}:1:2)`,
      `    at ${fungsi} (eval at ${umpan()} (${BUNDEL}:1:1), <anonymous>:${umpanAngka()}:2)`,
      `    at ${fungsi} (${BUNDEL}:${umpanAngka()}:${umpanAngka()})`,
      `    at ${BUNDEL}:14:7`,
    ].join('\n');
    await tangkap(galat);
  }
  // Pesan yang menyamar sebagai bingkai bundel: angkanya tidak boleh menjadi nomor baris atau kolom.
  const menyamar = new Error(`gagal\n    at x (${BUNDEL}:${catat('847291')}:${catat('20249917')})`);
  await tangkap(menyamar);
  // Sama, tetapi tanpa nama (kepala `stack` hanya berisi pesan) dan dengan pesan yang diubah sesudah stack dibaca.
  for (const buat of [
    (e) => { e.name = ''; },
    (e) => { assert.ok(e.stack); e.message = 'pesan pengganti'; },
  ]) {
    const galat = new Error(`gagal\n    at x (${BUNDEL}:${catat('847292')}:${catat('2024992')})`);
    buat(galat);
    await tangkap(galat);
  }

  // 3. Rute, sesi, galat API, dan jejak dari aplikasi.
  for (let i = 0; i < 14; i += 1) {
    ruteSekarang = [`/${umpan()}`, `/siswa/${umpan()}`, umpan(), `/aktivasi/${umpan()}`][i % 4];
    sesi = { isLoggedIn: true, userId: i % 2 ? umpan() : umpanAngka(), role: umpan(), accessToken: `t${i}`, name: umpan() };
    if (i % 3 === 0) sesi.userId = 41;
    pelanggan.forEach((fn) => fn());
    telemetri.jejak({ category: 'navigation', timestamp: umpanAngka(), message: umpan(), data: { to: ruteSekarang, from: umpan() } });
    telemetri.jejak({ category: umpan(), message: umpan(), data: { [umpan()]: umpan() } });
    const config = { method: i % 2 ? 'get' : umpan(), url: `/api/v1/${umpan()}/siswa/${umpan()}?${umpan()}=${umpan()}#${umpan()}` };
    const galat = Object.assign(new Error(umpan()), {
      isAxiosError: true,
      config: { ...config, data: umpan(), headers: { Authorization: umpan() } },
      response: { status: 500 + i, data: { kode: i % 2 ? umpanBesar() : umpan(), msg: umpan() } },
    });
    await pencegat[0][1](galat).catch(() => {});
    await pencegat[0][1]({ config: { method: 'get', url: umpan() }, response: { status: umpanAngka(), data: {} } }).catch(() => {});
    await Sentry.flush(2000);
  }

  // 4. Event mentah dengan umpan di setiap medan, lewat SDK langsung (mewakili perubahan SDK atau kode ceroboh).
  for (let i = 0; i < 14; i += 1) {
    const lingkup = Sentry.getCurrentScope();
    lingkup.setUser({ id: umpan(), email: umpan(), username: umpan() });
    lingkup.setTag(umpan(), umpan());
    lingkup.setExtra(umpan(), umpan());
    lingkup.setContext(umpan(), { [umpan()]: umpan() });
    lingkup.addAttachment({ filename: umpan(), data: umpan() });
    Sentry.addBreadcrumb({ category: 'api', timestamp: umpanAngka(), message: umpan(), data: { method: umpan(), path: umpan(), status_code: umpanAngka() } });
    Sentry.addBreadcrumb({ category: 'api', data: { method: 'GET', path: `/api/v1/${umpan()}/${umpan()}`, status_code: umpanAngka(), [umpan()]: umpan() } });
    Sentry.addBreadcrumb({ category: 'navigation', level: umpan(), type: umpan(), event_id: umpan(), data: { to: `/${umpan()}` } });
    Sentry.captureException(new Error(umpan()), {
      mechanism: { type: umpan(), handled: umpan(), data: { [umpan()]: umpan() } },
      data: {
        konteks: { pengguna: { id: umpanAngka(), peran: umpan(), sekolah_id: umpanAngka(), nama: umpan() }, rute: `/${umpan()}` },
        api: { metode: 'GET', jalur: `/api/v1/${umpan()}`, status: umpanAngka(), kode: umpanBesar() },
      },
    });
    Sentry.captureEvent({
      event_id: umpan(),
      timestamp: umpanAngka(),
      level: umpan(),
      platform: umpan(),
      environment: umpan(),
      release: `abseninaja-web@${huruf(9)}+${catat(huruf(10))}`,
      dist: umpan(),
      transaction: `/${umpan()}`,
      fingerprint: [umpan()],
      message: umpan(),
      logger: umpan(),
      server_name: umpan(),
      modules: { [umpan()]: umpan() },
      sdk: { name: umpan(), version: umpan() },
      request: { url: umpan(), data: umpan(), headers: { [umpan()]: umpan() }, query_string: umpan() },
      tags: { [umpan()]: umpan() },
      exception: {
        values: [{
          type: umpan(),
          value: umpan(),
          module: umpan(),
          thread_id: umpan(),
          mechanism: { type: umpan(), handled: umpan(), source: umpan(), data: { x: umpan() } },
          stacktrace: {
            frames: [
              {
                filename: BUNDEL, function: umpan(), module: umpan(), abs_path: umpan(), context_line: umpan(),
                pre_context: [umpan()], vars: { [umpan()]: umpan() }, lineno: umpanAngka(), colno: umpanAngka(), in_app: umpan(),
              },
              { filename: umpan(), function: umpan(), lineno: 1, colno: 1 },
            ],
          },
        }],
      },
      debug_meta: { images: [{ type: umpan(), code_file: umpan(), debug_id: umpan(), debug_file: umpan() }, { type: 'sourcemap', code_file: BUNDEL, debug_id: umpan() }] },
    });
    Sentry.captureMessage(umpan());
    await Sentry.flush(2000);
  }
});

after(async () => {
  await Sentry.close(500);
  globalThis.fetch = fetchAsli;
});

const kejadian = () => amplop.flatMap(([, butir]) => butir.map(([, isi]) => isi));

describe('amplop keluar terhadap umpan di setiap medan', () => {
  it('benar-benar ada dan masih berguna (uji tidak lulus karena kosong)', () => {
    assert.ok(rahasia.size > 500, `hanya ${rahasia.size} umpan`);
    assert.ok(kejadian().length > 150, `hanya ${kejadian().length} event`);
    const muatan = JSON.stringify(amplop);
    assert.ok(muatan.includes('"filename":"app:///assets/index-AbCd1234.js","lineno":12,"colno":345'), 'bingkai bundel sendiri hilang');
    assert.ok(muatan.includes('is not a function'), 'kerangka pesan hilang');
  });

  it('nihil dari seluruh umpan', () => {
    const muatan = JSON.stringify(amplop).toLowerCase();
    const bocor = [...rahasia].filter((nilai) => muatan.includes(nilai.toLowerCase()));
    assert.deepEqual(bocor.slice(0, 15), [], `${bocor.length} umpan bocor`);
  });

  it('setiap bingkai milik bundel sendiri dan tanpa nama fungsi', () => {
    const bingkai = kejadian().flatMap((e) => (e.exception?.values ?? []).flatMap((v) => v.stacktrace?.frames ?? []));
    assert.ok(bingkai.length > 0);
    for (const satu of bingkai) {
      assert.deepEqual(Object.keys(satu).filter((k) => !['filename', 'lineno', 'colno', 'in_app'].includes(k)), []);
      assert.equal(satu.filename, 'app:///assets/index-AbCd1234.js');
    }
  });
});
