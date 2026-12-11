// Uji luring: SDK Sentry asli, transport palsu, data umpan karangan. Yang diperiksa SELURUH amplop yang akan
// meninggalkan perangkat, bukan hanya fungsi penyaring.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import axios, { AxiosError } from 'axios';
import * as Sentry from '@sentry/react';
import { buatTelemetri, sambungkanAplikasi } from './telemetri.js';
import { pasangKlien } from './klienSentry.js';

const UUID_PENGGUNA = '550e8400-e29b-41d4-a716-446655440000';

// Semuanya karangan. Tidak satu pun boleh muncul pada muatan keluar.
const UMPAN = {
  sandi: 'Rahasia-Kucing-Terbang',
  email: 'umpan.murid@contoh-sekolah.sch.id',
  nis: '20249917',
  nisn: '0098877665',
  nik: '3201998877665544',
  nama: 'Zulaikha Umpanwati',
  telepon: '081299887766',
  token: 'tokenUmpanSangatRahasia9911',
  jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJ1bXBhbiI6MX0.tandaUmpanKarangan',
  catatan: 'izin berobat penyakit karangan',
  query: 'cari=KueriUmpan',
  console: 'LogKonsolUmpan',
  tambahan: 'DataTambahanUmpan',
  aktivasi: 'TautanAktivasiUmpan77',
  cloudinary: 's--TandaUmpan--',
  alamatIp: '203.0.113.77',
};
const SEMUA_UMPAN = Object.values(UMPAN);
const KALIMAT_UMPAN = `${SEMUA_UMPAN.join(' | ')} https://abseninaja.com/aktivasi/${UMPAN.aktivasi}?${UMPAN.query}`;

const amplop = [];
const permintaanJaringan = [];
const fetchAsli = globalThis.fetch;

const transportPalsu = () => ({
  send: async (isi) => { amplop.push(isi); return { statusCode: 200 }; },
  flush: async () => true,
});

const target = new EventTarget();
const keadaan = {
  user: {
    isLoggedIn: true, userId: UUID_PENGGUNA, role: 'admin sekolah', name: UMPAN.nama, email: UMPAN.email, accessToken: UMPAN.jwt,
  },
};
const store = { getState: () => keadaan, subscribe: () => () => {} };

const klienHttp = axios.create({
  baseURL: 'http://api.tiruan.test',
  adapter: async (config) => {
    const status = config.url.includes('/ditolak') ? 400 : 500;
    throw new AxiosError(`Request failed with status code ${status}`, 'ERR_BAD_RESPONSE', config, {}, {
      status,
      data: { msg: KALIMAT_UMPAN, kode: 'PENYIMPANAN_GAGAL', data: UMPAN },
      headers: { 'set-cookie': UMPAN.token },
      config,
    });
  },
});

let telemetri;

const kirimSemua = async () => {
  await telemetri.siap();
  await Sentry.flush(2000);
};

const kejadian = () => amplop.flatMap(([, butir]) => butir.map(([, isi]) => isi));

before(async () => {
  globalThis.fetch = async (...argumen) => { permintaanJaringan.push(argumen); return new Response(null, { status: 200 }); };
  telemetri = buatTelemetri({
    konfigurasi: { dsn: 'https://publik@sentry.tiruan.test/1', lingkungan: 'uji', rilis: 'abseninaja-web@0.1.0+abcdef123456' },
    muatKlien: async () => ({ pasangKlien: (opsi) => pasangKlien({ ...opsi, transport: transportPalsu }) }),
    peramban: { alamat: () => `/aktivasi/${UMPAN.aktivasi}`, daring: () => true },
  });
  sambungkanAplikasi({
    telemetri,
    target,
    store,
    klienHttp,
    cocokkanRute: (jalur) => (jalur.startsWith('/aktivasi/') ? '/aktivasi/:token' : '/tidak-dikenal'),
    dekode: () => ({ sekolahId: 31, name: UMPAN.nama, email: UMPAN.email }),
    daftarRute: new Set(['/aktivasi/:token', '/tidak-dikenal']),
    berkas: new Map([['http://app.tiruan.test/assets/index-abc.js', 'app:///assets/index-abc.js']]),
  });
  await telemetri.siap();

  // Kode ceroboh: semua yang dapat ditempelkan ke scope SDK diisi umpan.
  const lingkup = Sentry.getCurrentScope();
  lingkup.setUser({ id: UMPAN.nisn, email: UMPAN.email, username: UMPAN.nama, ip_address: UMPAN.alamatIp });
  lingkup.setTag('nama', UMPAN.nama);
  lingkup.setExtra('tambahan', UMPAN);
  lingkup.setContext('catatan', { isi: UMPAN.catatan });
  lingkup.setFingerprint([UMPAN.nama]);
  lingkup.setTransactionName(`/aktivasi/${UMPAN.aktivasi}`);
  lingkup.addAttachment({ filename: 'umpan.txt', data: KALIMAT_UMPAN });
  for (const category of ['console', 'ui.click', 'fetch', 'xhr']) {
    Sentry.addBreadcrumb({ category, message: KALIMAT_UMPAN, data: { url: KALIMAT_UMPAN, arguments: SEMUA_UMPAN } });
  }
  Sentry.addBreadcrumb({ category: 'navigation', message: KALIMAT_UMPAN, data: { from: `/aktivasi/${UMPAN.aktivasi}`, to: `/aktivasi/${UMPAN.aktivasi}` } });
  Sentry.addBreadcrumb({ category: 'api', data: { method: 'GET', path: `/api/v1/aktivasi/${UMPAN.aktivasi}?${UMPAN.query}`, status_code: 200, body: UMPAN } });
  const senyap = console.log;
  console.log = () => {};
  console.log(UMPAN.console);
  console.log = senyap;

  // 1. galat render (dari ErrorBoundary)
  const render = new TypeError(`${KALIMAT_UMPAN} gagal`);
  render.rincian = UMPAN;
  render.stack = `TypeError: ${KALIMAT_UMPAN} gagal\n    at ${UMPAN.nama} (https://res.cloudinary.com/demo/${UMPAN.cloudinary}/a.js:1:1)\n    at simpan (http://app.tiruan.test/assets/index-abc.js?${UMPAN.query}:10:5)`;
  telemetri.tangkap(render, { mekanisme: 'react_error_boundary' });
  // 2. galat tak tertangani
  target.dispatchEvent(Object.assign(new Event('error'), { error: new Error(KALIMAT_UMPAN, { cause: new Error(UMPAN.sandi) }) }));
  // 3. janji ditolak dengan objek dan teks
  target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: { ...UMPAN } }));
  target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: KALIMAT_UMPAN }));
  // 4. 500 API berisi umpan pada badan, query, header, dan jawaban
  await klienHttp.post(`/api/v1/admin-sekolah/siswa/${UMPAN.nisn}?${UMPAN.query}`, UMPAN, {
    headers: { Authorization: `Bearer ${UMPAN.jwt}`, Cookie: UMPAN.token },
  }).catch(() => {});
  // 5. pemanggilan SDK langsung
  Sentry.captureMessage(KALIMAT_UMPAN);
  Sentry.captureException(new Error(KALIMAT_UMPAN), { extra: UMPAN, tags: { n: UMPAN.nama }, user: { email: UMPAN.email } });
  Sentry.captureEvent({ message: KALIMAT_UMPAN, request: { url: KALIMAT_UMPAN, data: UMPAN }, extra: UMPAN, server_name: UMPAN.nama });
  Sentry.logger.error(KALIMAT_UMPAN);
  Sentry.metrics.count('umpan', 1, { attributes: { nama: UMPAN.nama } });
  Sentry.captureFeedback?.({ message: KALIMAT_UMPAN, email: UMPAN.email, name: UMPAN.nama });
  Sentry.captureCheckIn?.({ monitorSlug: UMPAN.nama, status: 'ok' });
  await kirimSemua();
});

after(async () => {
  await Sentry.close(500);
  globalThis.fetch = fetchAsli;
});

describe('muatan keluar', () => {
  it('benar-benar ada (uji tidak lulus karena kosong)', () => {
    assert.ok(kejadian().length >= 6, `hanya ${kejadian().length} event`);
  });

  it('nihil dari seluruh data umpan', () => {
    const muatan = JSON.stringify(amplop);
    for (const [nama, nilai] of Object.entries(UMPAN)) {
      assert.ok(!muatan.includes(nilai), `umpan "${nama}" bocor`);
    }
    for (const potongan of ['Zulaikha', 'Umpanwati', 'cloudinary', 'KueriUmpan', 'Bearer', 'Authorization', 'set-cookie', '/Users/', 'file:']) {
      assert.ok(!muatan.includes(potongan), `potongan "${potongan}" bocor`);
    }
  });

  it('hanya butir "event": tanpa sesi, log, metrik, lampiran, laporan klien, atau jejak tracing', () => {
    for (const [kepala, butir] of amplop) {
      assert.deepEqual(Object.keys(kepala).filter((k) => !['event_id', 'sent_at', 'sdk'].includes(k)), []);
      assert.deepEqual(butir.map(([h]) => h.type), ['event']);
    }
  });

  it('setiap event hanya berisi medan yang diizinkan', () => {
    const izin = new Set([
      'event_id', 'timestamp', 'platform', 'level', 'environment', 'release', 'transaction', 'tags', 'fingerprint', 'user',
      'exception', 'debug_meta', 'breadcrumbs', 'sdk',
    ]);
    for (const event of kejadian()) {
      assert.deepEqual(Object.keys(event).filter((k) => !izin.has(k)), []);
      assert.equal(event.environment, 'uji');
      assert.equal(event.release, 'abseninaja-web@0.1.0+abcdef123456');
      assert.equal(event.sdk.settings.infer_ip, 'never');
    }
  });

  it('galat dari aplikasi membawa pengguna (id, peran, sekolah_id), pola rute, dan jejak API', () => {
    const render = kejadian().find((e) => e.exception?.values[0].mechanism?.type === 'react_error_boundary');
    assert.deepEqual(render.user, { id: UUID_PENGGUNA, peran: 'admin sekolah', sekolah_id: 31 });
    assert.equal(render.transaction, '/aktivasi/:token');
    assert.equal(render.exception.values[0].type, 'TypeError');
    // Bingkai Cloudinary dibuang seluruhnya; bingkai bundel sendiri tinggal tanpa nama fungsi.
    assert.deepEqual(
      render.exception.values[0].stacktrace.frames,
      [{ filename: 'app:///assets/index-abc.js', lineno: 10, colno: 5, in_app: true }],
    );
    assert.deepEqual(
      render.breadcrumbs.map((b) => b.category).filter((c) => !['navigation', 'api'].includes(c)),
      [],
    );
  });

  it('mekanisme tak tertangani ditandai belum ditangani', () => {
    const jenis = kejadian().map((e) => e.exception?.values[0].mechanism).filter(Boolean);
    assert.ok(jenis.some((m) => m.type === 'onerror' && m.handled === false));
    assert.ok(jenis.some((m) => m.type === 'onunhandledrejection' && m.handled === false));
  });

  it('500 API terkirim sekali dengan metode, pola jalur, status, dan kode saja', () => {
    const api = kejadian().filter((e) => e.exception?.values[0].type === 'GalatApi');
    assert.equal(api.length, 1);
    assert.equal(api[0].exception.values[0].value, 'POST /api/v1/admin-sekolah/siswa/:id menjawab 500');
    assert.deepEqual(api[0].tags, {
      rute: '/aktivasi/:token', metode: 'POST', jalur: '/api/v1/admin-sekolah/siswa/:id', status_http: 500, kode_galat: 'PENYIMPANAN_GAGAL',
    });
  });

  it('tidak memakai jaringan di luar transport yang diberikan', () => {
    assert.deepEqual(permintaanJaringan, []);
  });

  it('4xx berpesan tidak terkirim, dan galat API yang lolos ke penolakan tak tertangani tidak terkirim dua kali', async () => {
    const sebelum = kejadian().length;
    await klienHttp.get('/api/v1/konteks/ditolak').catch(() => {});
    const galat = await klienHttp.get('/api/v1/konteks').catch((e) => e);
    target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: galat }));
    await kirimSemua();
    assert.equal(kejadian().length, sebelum + 1);
  });

  it('500 beruntun dari endpoint berbeda terkirim semua; pengulangan endpoint yang sama hanya sekali', async () => {
    const sebelum = kejadian().length;
    for (const jalur of ['siswa', 'guru', 'guru', 'guru', 'kelas']) {
      await klienHttp.get(`/api/v1/admin-sekolah/${jalur}`).catch(() => {});
      await Sentry.flush(2000);
    }
    assert.deepEqual(
      kejadian().slice(sebelum).map((e) => e.exception.values[0].value),
      ['siswa', 'guru', 'kelas'].map((jalur) => `GET /api/v1/admin-sekolah/${jalur} menjawab 500`),
    );
  });

  it('klien HTTP tidak mendapat header sentry-trace atau baggage', async () => {
    const galat = await klienHttp.get('/api/v1/konteks').catch((e) => e);
    const kunci = Object.keys(galat.config.headers.toJSON()).map((k) => k.toLowerCase());
    assert.deepEqual(kunci.filter((k) => ['sentry-trace', 'baggage', 'traceparent'].includes(k)), []);
  });
});
