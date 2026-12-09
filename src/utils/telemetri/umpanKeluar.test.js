// Uji umpan menyeluruh atas muatan yang meninggalkan perangkat. Klien SDK Sentry sungguhan dipasang lewat
// `pasangKlien` dengan transport palsu yang menampung amplop mentah: tanpa jaringan, DSN hanya alamat tiruan
// (`localhost.invalid`, tidak pernah dapat diselesaikan), tidak ada event nyata.
//
// Tiga kelompok data yang tidak boleh keluar (vault "2026-11-27 Aturan Telemetri Sentry Tiga Repo", bagian 2 dan 11):
//   1. isian pengguna  2. URL  3. teks galat mentah (pesan, nama fungsi, slot dinamis pesan mesin).
// Umpan semuanya karangan. Skenario yang sama dijalankan lagi dengan penyaring dilepas atau dirusak (kendali): bila
// umpan tidak muncul di sana, uji ini tidak membuktikan apa-apa dan gagal.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import axios, { AxiosError } from 'axios';
import * as Sentry from '@sentry/react';
import { buatTelemetri, sambungkanAplikasi } from './telemetri.js';
import { hanyaGalat, pasangKlien } from './klienSentry.js';
import { KODE_TIDAK_DIKENAL, saringBreadcrumb, saringEvent } from './saring.js';
import { pesanKerangka } from './kerangkaPesan.js';
import { muatModulUji } from '../ujiKomponen.js';

const DSN_TIRUAN = 'https://kunci@localhost.invalid/1';
const RILIS = 'abseninaja-web@0.1.0+abcdef123456';
const UUID_PENGGUNA = '550e8400-e29b-41d4-a716-446655440000';
const BERKAS_APP = 'app:///assets/index-abc.js';
const RUTE = new Set(['/aktivasi/:token', '/siswa/:id', '/tidak-dikenal']);
// Tiap bingkai dari berkas uji ini dianggap berkas bundel aplikasi, agar bingkai nyata (dengan nama fungsi umpan)
// sampai ke penyaring dan terbukti hanya menyisakan nama berkas dari daftar tertutup.
const BERKAS_UJI = import.meta.url;

// ───────────────────────────── umpan (karangan) ─────────────────────────────
const UMPAN = {
  sandi: 'Sandi-Umpan-Kucing-Terbang',
  email: 'umpan.murid@contoh-sekolah.sch.id',
  nis: '20249917',
  nisn: '0098877665',
  nik: '3201998877665544',
  telepon: '081299887766',
  nama: 'Zulaikha Umpanwati',
  namaGabung: 'ZulaikhaUmpanwati',
  token: 'tokenUmpanSangatRahasia9911',
  jwt: 'eyJhbGciOiJIUzI1NiJ9.eyJ1bXBhbiI6MX0.tandaUmpanKarangan',
  pin: 'PIN 847291',
  catatan: 'izin berobat diagnosis-karangan-demam-berdarah',
  kesehatan: 'riwayat-alergi-obat-umpan',
  query: 'cari=KueriUmpan',
  hash: 'fragmenUmpan42',
  console: 'LogKonsolUmpan',
  tambahan: 'DataTambahanUmpan',
  aktivasi: 'TautanAktivasiUmpan77',
  cloudinary: 's--TandaUmpanCloud--',
  alamatIp: '203.0.113.77',
  penyimpanan: 'NilaiPenyimpananUmpan',
  isianKolom: 'IsianKolomUmpanTik',
  targetKlik: 'button#TombolUmpanSimpan',
  fungsiA: 'fungsiUmpanSatuZulaikha',
  fungsiB: 'FungsiUmpanDuaRahasiaKucing',
  fungsiC: 'metodeUmpanTigaNik3201',
  properti: 'propertiUmpanNisn0098877665',
  slotKonteks: 'SlotKonteksUmpanKejam',
};
const SEMUA_UMPAN = Object.values(UMPAN);
const ALAMAT_AKTIVASI = `https://abseninaja.tiruan.test/aktivasi/${UMPAN.aktivasi}?${UMPAN.query}#${UMPAN.hash}`;
const ALAMAT_CLOUDINARY = `https://res.cloudinary.com/demo/image/upload/${UMPAN.cloudinary}/v1/logo.png?_a=${UMPAN.token}`;
const KALIMAT_UMPAN = `${SEMUA_UMPAN.join(' | ')} ${ALAMAT_AKTIVASI} ${ALAMAT_CLOUDINARY}`;

// Penghubung sederhana nama berbeda (huruf kecil, kode URL, potongan nama) agar penyaring yang hanya mengubah
// bentuk tetap tertangkap.
const BENTUK_LAIN = [
  ...SEMUA_UMPAN.map((u) => encodeURIComponent(u)),
  ...SEMUA_UMPAN.map((u) => u.toLowerCase()),
  'Zulaikha', 'Umpanwati', 'cloudinary', 'KueriUmpan', 'Bearer', 'Authorization', 'set-cookie', '/Users/', 'file:',
  'localhost.invalid', 'kunci@', 'sentry-trace', 'baggage',
];

// ───────────────────────────── galat nyata dari mesin JS ─────────────────────────────
const lempar = (galat) => { throw galat; };
const tangkapGalat = (kerja) => { try { kerja(); } catch (galat) { return galat; } return new Error('tidak melempar'); };

// Pemanggil bernama umpan: bingkai tumpukan nyata memuat nama fungsi ini.
const objekNama = { [UMPAN.fungsiC]() { return lempar(new TypeError(`galat dari ${UMPAN.fungsiC}`)); } };
function FungsiUmpanDuaRahasiaKucing() { return objekNama[UMPAN.fungsiC](); }
const fungsiUmpanSatuZulaikha = () => FungsiUmpanDuaRahasiaKucing();

const galatNyata = () => {
  const kosong = undefined;
  const objek = {};
  const tak_tahu = null;
  return [
    tangkapGalat(fungsiUmpanSatuZulaikha),
    // slot dinamis pesan mesin: nama properti dan ekspresi ikut tertulis di pesan
    tangkapGalat(() => kosong.propertiUmpanNisn0098877665),
    tangkapGalat(() => kosong[UMPAN.nik]),
    tangkapGalat(() => objek.ZulaikhaUmpanwati.RahasiaKucing),
    tangkapGalat(() => objek.metodeNik3201998877665544()),
    tangkapGalat(() => { const { nik3201998877665544: _tidakDipakai } = tak_tahu; }),
    // eslint-disable-next-line no-undef
    tangkapGalat(() => namaMuridUmpanWati_0098877665),
    tangkapGalat(() => JSON.parse(`{"nama": ${UMPAN.nama}`)),
    tangkapGalat(() => JSON.parse(`${UMPAN.sandi}`)),
    tangkapGalat(() => new URL(`${UMPAN.nama}?${UMPAN.query}`)),
    tangkapGalat(() => new (objek.KelasUmpanNik3201998877665544)()),
    tangkapGalat(() => [...objek.DaftarUmpanNisn0098877665]),
    tangkapGalat(() => atob(`${UMPAN.nama}###`)),
    tangkapGalat(() => structuredClone({ [UMPAN.nama]: () => UMPAN.sandi })),
    tangkapGalat(() => new Array(-1)),
    tangkapGalat(() => decodeURIComponent('%E0%A4%A')),
    // pesan mesin yang hanya dapat dibuat peramban, ditiru bentuk persisnya
    new DOMException(`Failed to execute 'querySelector' on 'Document': '#nik${UMPAN.nik}' is not a valid selector.`, 'SyntaxError'),
    new TypeError(`Failed to execute 'fetch' on 'Window': Failed to parse URL from ${ALAMAT_AKTIVASI}`),
    new TypeError(`Cannot read properties of undefined (reading '${UMPAN.nama}')`),
    new TypeError(`${UMPAN.namaGabung} is not a function`),
    new SyntaxError(`Unexpected token 'Z', "${UMPAN.nama}" is not valid JSON`),
    new SyntaxError(`JSON.parse: unexpected character at line 1 column 3 of the JSON data ${UMPAN.sandi}`),
    new Error(KALIMAT_UMPAN, { cause: new Error(UMPAN.sandi, { cause: UMPAN }) }),
    new globalThis.AggregateError([new Error(UMPAN.email), new Error(UMPAN.catatan)], UMPAN.kesehatan),
    Object.assign(new Error(UMPAN.nama), { name: UMPAN.namaGabung, rincian: UMPAN, code: UMPAN.nisn }),
  ];
};

// ───────────────────────────── perekam transport ─────────────────────────────
const buatPerekam = () => {
  const amplop = [];
  return {
    amplop,
    transport: () => ({
      send: async (isi) => { amplop.push(isi); return { statusCode: 200 }; },
      flush: async () => true,
    }),
  };
};

/** Semua kejadian yang keluar, tanpa kepala amplop. */
const kejadianDari = (amplop) => amplop.flatMap(([, butir]) => butir.map(([, isi]) => isi));

// ───────────────────────────── lingkungan peramban tiruan ─────────────────────────────
const pasangLingkungan = () => {
  const bacaan = { penyimpanan: 0 };
  const penyimpanan = () => new Proxy({ kunci: UMPAN.penyimpanan, isian: UMPAN.isianKolom }, {
    get: (sasaran, kunci) => {
      if (typeof kunci === 'string') bacaan.penyimpanan += 1;
      return sasaran[kunci];
    },
  });
  const asli = {
    localStorage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage'),
    sessionStorage: Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage'),
    location: Object.getOwnPropertyDescriptor(globalThis, 'location'),
  };
  Object.defineProperty(globalThis, 'localStorage', { value: penyimpanan(), configurable: true, writable: true });
  Object.defineProperty(globalThis, 'sessionStorage', { value: penyimpanan(), configurable: true, writable: true });
  Object.defineProperty(globalThis, 'location', {
    value: { href: ALAMAT_AKTIVASI, search: `?${UMPAN.query}`, hash: `#${UMPAN.hash}`, pathname: `/aktivasi/${UMPAN.aktivasi}` },
    configurable: true,
    writable: true,
  });
  return {
    bacaan,
    lepas: () => Object.entries(asli).forEach(([nama, deskriptor]) => {
      if (deskriptor) Object.defineProperty(globalThis, nama, deskriptor);
      else delete globalThis[nama];
    }),
  };
};

// Sisa dari putaran sebelumnya dibuang; skenario mengisi ulang semuanya dengan umpan.
const bersihkanLingkup = () => {
  for (const lingkup of [Sentry.getCurrentScope(), Sentry.getIsolationScope(), Sentry.getGlobalScope()]) {
    lingkup.setUser(null);
    lingkup.setFingerprint([]);
    lingkup.setLevel(undefined);
    lingkup.clearBreadcrumbs();
    lingkup.clearAttachments();
  }
};

// Kode ceroboh: semua yang dapat ditempelkan ke scope SDK diisi umpan, di ketiga scope.
const cemariLingkup = () => {
  for (const lingkup of [Sentry.getCurrentScope(), Sentry.getIsolationScope(), Sentry.getGlobalScope()]) {
    lingkup.setUser({ id: UMPAN.nisn, email: UMPAN.email, username: UMPAN.nama, ip_address: UMPAN.alamatIp });
    lingkup.setTag('nama', UMPAN.nama);
    lingkup.setTags({ telepon: UMPAN.telepon, nik: UMPAN.nik });
    lingkup.setExtra('tambahan', UMPAN);
    lingkup.setExtras({ catatan: UMPAN.catatan, kesehatan: UMPAN.kesehatan });
    lingkup.setContext('catatan', { isi: UMPAN.catatan, nis: UMPAN.nis });
    lingkup.setFingerprint([UMPAN.nama]);
    lingkup.setTransactionName(`/aktivasi/${UMPAN.aktivasi}`);
    lingkup.addAttachment({ filename: 'umpan.txt', data: KALIMAT_UMPAN });
    lingkup.setLevel('fatal');
  }
  Sentry.setUser({ id: UMPAN.nisn, email: UMPAN.email, username: UMPAN.nama });
  Sentry.setTag('sandi', UMPAN.sandi);
  Sentry.setExtra('pin', UMPAN.pin);
  Sentry.setContext('lokasi', { href: ALAMAT_AKTIVASI });
};

// ───────────────────────────── skenario ─────────────────────────────
const klienHttp = axios.create({
  baseURL: 'https://api.tiruan.test',
  adapter: async (config) => {
    const status = config.url.includes('/ditolak') ? 400 : (config.url.includes('/gerbang') ? 502 : 500);
    const kode = config.url.includes('/kodeumpan') ? UMPAN.nisn : 'PENYIMPANAN_GAGAL';
    throw new AxiosError(`Request failed with status code ${status}: ${UMPAN.sandi}`, 'ERR_BAD_RESPONSE', config, {}, {
      status,
      statusText: UMPAN.nama,
      data: { msg: KALIMAT_UMPAN, kode, data: UMPAN, token: UMPAN.token },
      headers: { 'set-cookie': UMPAN.token, 'x-umpan': UMPAN.email },
      config,
    });
  },
});

/**
 * Menjalankan seluruh skenario terhadap satu klien SDK sungguhan. `penyaring` mengganti penyusun (untuk kendali);
 * tanpa itu yang dipakai penyusun sebenarnya.
 */
const jalankanSkenario = async ({ penyaring } = {}) => {
  const perekam = buatPerekam();
  const jaringan = [];
  const fetchAsli = globalThis.fetch;
  globalThis.fetch = async (...argumen) => { jaringan.push(argumen); return new Response(null, { status: 200 }); };
  const lingkungan = pasangLingkungan();
  bersihkanLingkup();
  // console diredam SEBELUM klien dipasang: bila SDK membungkusnya, pembungkus itu terlihat dan teks umpan masuk jejak.
  const konsolAsli = { log: console.log, error: console.error };
  const redam = () => {};
  console.log = redam;
  console.error = redam;

  const target = new EventTarget();
  const keadaan = {
    user: {
      isLoggedIn: true, userId: UUID_PENGGUNA, role: 'admin sekolah', name: UMPAN.nama, email: UMPAN.email, accessToken: UMPAN.jwt,
    },
  };
  let alamat = `/aktivasi/${UMPAN.aktivasi}?${UMPAN.query}#${UMPAN.hash}`;
  const telemetri = buatTelemetri({
    konfigurasi: { dsn: DSN_TIRUAN, lingkungan: 'uji', rilis: RILIS },
    muatKlien: async () => ({
      pasangKlien: (opsi) => pasangKlien({ ...opsi, transport: perekam.transport, ...(penyaring ? { penyaring } : {}) }),
    }),
    peramban: { alamat: () => alamat, daring: () => true },
  });
  sambungkanAplikasi({
    telemetri,
    target,
    store: { getState: () => keadaan, subscribe: () => () => {} },
    klienHttp,
    cocokkanRute: (jalur) => (jalur.startsWith('/aktivasi/') ? '/aktivasi/:token' : '/tidak-dikenal'),
    dekode: () => ({ sekolahId: 31, name: UMPAN.nama, email: UMPAN.email }),
    daftarRute: RUTE,
    berkas: new Map([[BERKAS_UJI, BERKAS_APP]]),
  });
  await telemetri.siap();
  const klien = Sentry.getClient();

  // Pengguna dengan medan tambahan (nama, email) dari sumber pemanggil.
  telemetri.setPengguna({ id: UUID_PENGGUNA, peran: 'admin sekolah', sekolah_id: 31, name: UMPAN.nama, email: UMPAN.email });
  cemariLingkup();

  // console nyata: bila SDK membungkusnya, teks umpan menjadi breadcrumb
  const konsolDiganti = console.log !== redam || console.error !== redam;
  console.log(UMPAN.console, UMPAN);
  console.error(UMPAN.sandi);

  // breadcrumb dari aplikasi dan dari kode ceroboh
  telemetri.jejak({ category: 'navigation', data: { to: telemetri.ruteDari(alamat.split(/[?#]/)[0]), from: ALAMAT_AKTIVASI } });
  telemetri.jejak({ category: 'api', data: { method: 'post', path: `/api/v1/admin-sekolah/siswa/${UMPAN.nisn}?${UMPAN.query}`, status_code: 500 } });
  telemetri.jejak({ category: 'api', data: { method: 'GET', path: ALAMAT_CLOUDINARY, status_code: 200 } });
  telemetri.jejak({ category: 'ui.click', message: UMPAN.targetKlik, data: { value: UMPAN.isianKolom } });
  for (const category of ['console', 'ui.click', 'ui.input', 'fetch', 'xhr', 'navigation', 'history']) {
    Sentry.addBreadcrumb({
      category,
      message: KALIMAT_UMPAN,
      data: { url: ALAMAT_AKTIVASI, from: ALAMAT_AKTIVASI, to: ALAMAT_AKTIVASI, arguments: SEMUA_UMPAN, value: UMPAN.isianKolom },
    });
  }
  Sentry.addBreadcrumb({
    category: 'api',
    data: { method: 'GET', path: `/api/v1/aktivasi/${UMPAN.aktivasi}?${UMPAN.query}`, status_code: 200, body: UMPAN },
  });

  // galat aplikasi: nyata dari mesin, lewat jalur penangkap aplikasi
  for (const galat of galatNyata()) telemetri.tangkap(galat, { mekanisme: 'generic' });
  // galat render, melalui ErrorBoundary sungguhan
  const { boundary: { default: ErrorBoundary } } = await muatModulUji(
    { boundary: 'src/ErrorBoundary.jsx' },
    { tiruan: { 'telemetri/index\\.js$': 'export const telemetri = { tangkap: () => {} };' } },
  );
  const galatRender = tangkapGalat(() => objekNama[UMPAN.fungsiC]());
  const batas = new ErrorBoundary({ children: null, telemetri, peramban: { muatUlang: () => {} } });
  batas.componentDidCatch(galatRender, { componentStack: `\n    at ${UMPAN.fungsiB} (${ALAMAT_AKTIVASI})` });
  // galat tak tertangani dan janji ditolak dengan berbagai bentuk
  target.dispatchEvent(Object.assign(new Event('error'), { error: new Error(KALIMAT_UMPAN, { cause: new Error(UMPAN.sandi) }) }));
  target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: { ...UMPAN } }));
  target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: KALIMAT_UMPAN }));
  target.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new TypeError(`${UMPAN.nama} is not a function`) }));
  // galat API: jawaban 500, 502 dengan kode asing, URL luar, dan badan permintaan umpan
  await klienHttp.post(`/api/v1/admin-sekolah/siswa/${UMPAN.nisn}?${UMPAN.query}#${UMPAN.hash}`, UMPAN, {
    headers: { Authorization: `Bearer ${UMPAN.jwt}`, Cookie: UMPAN.token },
  }).catch(() => {});
  await klienHttp.get(`/api/v1/siswa/${UMPAN.nik}/gerbang/kodeumpan`).catch(() => {});
  await klienHttp.get(ALAMAT_CLOUDINARY, { baseURL: undefined }).catch(() => {});
  // peralihan halaman memuat alamat berisi token, lalu galat berikutnya mengambil rute dari alamat itu
  alamat = `/aktivasi/${UMPAN.aktivasi}?${UMPAN.query}`;
  telemetri.tangkap(new TypeError(UMPAN.nama), { mekanisme: 'generic' });

  // pemanggilan SDK langsung (melewati aplikasi), seperti kode ceroboh atau pustaka lain
  Sentry.captureMessage(KALIMAT_UMPAN, { extra: UMPAN, tags: { x: UMPAN.nama } });
  Sentry.captureException(new Error(KALIMAT_UMPAN), {
    extra: UMPAN, tags: { n: UMPAN.nama }, user: { email: UMPAN.email }, contexts: { c: UMPAN }, fingerprint: [UMPAN.nama],
    level: 'fatal', data: { api: { metode: 'GET', jalur: ALAMAT_AKTIVASI, status: 500, kode: UMPAN.sandi }, konteks: { rute: ALAMAT_AKTIVASI } },
  });
  Sentry.captureEvent({
    message: KALIMAT_UMPAN,
    logentry: { message: KALIMAT_UMPAN, params: SEMUA_UMPAN },
    request: { url: ALAMAT_AKTIVASI, query_string: UMPAN.query, cookies: { sesi: UMPAN.token }, headers: { Authorization: UMPAN.jwt }, data: UMPAN },
    extra: UMPAN,
    contexts: { device: { name: UMPAN.nama }, runtime: { name: UMPAN.nama } },
    tags: { nama: UMPAN.nama },
    user: { email: UMPAN.email, id: UMPAN.nisn },
    server_name: UMPAN.nama,
    transaction: ALAMAT_AKTIVASI,
    exception: { values: [{ type: UMPAN.namaGabung, value: UMPAN.sandi, stacktrace: { frames: [{ filename: ALAMAT_AKTIVASI, function: UMPAN.fungsiA, vars: UMPAN }] } }] },
    breadcrumbs: [{ category: 'console', message: UMPAN.console }, { category: 'fetch', data: { url: ALAMAT_AKTIVASI } }],
    sdk: { name: UMPAN.nama, version: UMPAN.nik },
  });
  // Event bertipe selain galat melewati `beforeSend` SDK (hanya event tanpa `type` yang disaring olehnya).
  for (const type of ['transaction', 'feedback', 'replay_event', 'profile', 'check_in', 'log', 'baru_di_sdk']) {
    Sentry.captureEvent({
      type, message: KALIMAT_UMPAN, extra: UMPAN, request: { url: ALAMAT_AKTIVASI }, user: { email: UMPAN.email },
      exception: { values: [{ type: 'Error', value: UMPAN.sandi }] }, start_timestamp: Date.now() / 1000, spans: [{ description: ALAMAT_AKTIVASI }],
    });
  }
  Sentry.withScope((lingkup) => {
    lingkup.setExtra('umpan', UMPAN);
    lingkup.setUser({ email: UMPAN.email });
    Sentry.captureException(new Error(UMPAN.catatan));
  });
  Sentry.logger.error(KALIMAT_UMPAN);
  Sentry.metrics.count('umpan', 1, { attributes: { nama: UMPAN.nama } });
  Sentry.captureFeedback?.({ message: KALIMAT_UMPAN, email: UMPAN.email, name: UMPAN.nama, url: ALAMAT_AKTIVASI });
  Sentry.captureCheckIn?.({ monitorSlug: UMPAN.nama, status: 'ok' });
  Sentry.startSession?.();
  Sentry.captureSession?.(true);
  // Tracing mati: span tidak merekam, jadi tidak ada transaksi maupun jejak untuk dirambatkan.
  let spanMerekam;
  await Sentry.startSpan({ name: ALAMAT_AKTIVASI, attributes: { nama: UMPAN.nama } }, async (span) => {
    spanMerekam = span.isRecording();
    await klienHttp.get('/api/v1/konteks').catch(() => {});
  });

  // amplop yang disodorkan langsung ke klien, di luar beforeSend (galat internal SDK, replay lama, dan sebagainya)
  const mentah = Date.now() / 1000;
  const event = { event_id: 'a'.repeat(32), message: KALIMAT_UMPAN, extra: UMPAN, request: { url: ALAMAT_AKTIVASI } };
  klien.sendEnvelope([
    { event_id: event.event_id, sent_at: new Date().toISOString(), dsn: DSN_TIRUAN, trace: { transaction: ALAMAT_AKTIVASI } },
    [
      [{ type: 'event' }, event],
      [{ type: 'transaction' }, { ...event, type: 'transaction', start_timestamp: mentah, spans: [{ description: ALAMAT_AKTIVASI }] }],
      [{ type: 'session' }, { sid: UMPAN.token, did: UMPAN.email, init: true, started: new Date().toISOString(), attrs: { ip_address: UMPAN.alamatIp } }],
      [{ type: 'sessions' }, { aggregates: [], attrs: { release: UMPAN.nama } }],
      [{ type: 'client_report' }, { timestamp: mentah, discarded_events: [], [UMPAN.nama]: UMPAN.sandi }],
      [{ type: 'user_report' }, { event_id: event.event_id, name: UMPAN.nama, email: UMPAN.email, comments: UMPAN.catatan }],
      [{ type: 'feedback' }, { ...event, contexts: { feedback: { message: UMPAN.catatan, contact_email: UMPAN.email, name: UMPAN.nama } } }],
      [{ type: 'replay_event' }, { ...event, urls: [ALAMAT_AKTIVASI], replay_type: 'session' }],
      [{ type: 'replay_recording', length: 1 }, JSON.stringify([{ type: 3, data: { text: UMPAN.isianKolom, value: UMPAN.sandi } }])],
      [{ type: 'attachment', filename: 'umpan.txt', content_type: 'text/plain' }, KALIMAT_UMPAN],
      [{ type: 'profile' }, { ...event, profile: { frames: [{ function: UMPAN.fungsiA }] } }],
      [{ type: 'profile_chunk' }, { ...event, profile: { frames: [{ function: UMPAN.fungsiB }] } }],
      [{ type: 'check_in' }, { check_in_id: event.event_id, monitor_slug: UMPAN.nama, status: 'ok' }],
      [{ type: 'log' }, { items: [{ body: KALIMAT_UMPAN, attributes: { nama: { value: UMPAN.nama } } }] }],
      [{ type: 'trace_metric' }, { items: [{ name: 'umpan', attributes: { nama: { value: UMPAN.nama } } }] }],
      [{ type: 'span' }, { items: [{ name: ALAMAT_AKTIVASI }] }],
      [{ type: 'unknown_baru' }, { isi: KALIMAT_UMPAN }],
    ],
  ]);

  await telemetri.siap();
  await Sentry.flush(3000);

  const hasil = {
    amplop: perekam.amplop,
    jaringan,
    konsolDiganti,
    spanMerekam,
    bacaanPenyimpanan: lingkungan.bacaan.penyimpanan,
    opsi: klien.getOptions(),
    integrasi: Object.keys(klien.getOptions().integrations ?? {}).length,
  };
  await Sentry.close(500);
  console.log = konsolAsli.log;
  console.error = konsolAsli.error;
  globalThis.fetch = fetchAsli;
  lingkungan.lepas();
  return hasil;
};

// ───────────────────────────── pemeriksa ─────────────────────────────
const sebagaiTeks = (amplop) => JSON.stringify(amplop);

const umpanYangMuncul = (amplop) => {
  const teks = sebagaiTeks(amplop);
  return [...SEMUA_UMPAN, ...BENTUK_LAIN].filter((u) => teks.includes(u));
};

const periksaTepat = (objek, kunciBoleh, label) => {
  assert.ok(objek !== null && typeof objek === 'object', `${label} bukan objek`);
  assert.deepEqual(Object.keys(objek).filter((k) => !kunciBoleh.includes(k)), [], `${label}: kunci di luar daftar izin`);
};

const POLA_JALUR = /^(?:\[luar\]|\/(?:[a-z0-9-]+|:id|:token)(?:\/(?:[a-z0-9-]+|:id|:token))*)$/;
const JENIS_BOLEH = new Set([
  'Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'AggregateError', 'DOMException', 'DataCloneError',
  'UnhandledRejection', 'GalatApi', 'AxiosError',
]);
const MEKANISME_BOLEH = new Set(['generic', 'react_error_boundary', 'onerror', 'onunhandledrejection', 'axios']);
const KERANGKA_TETAP_TAMBAHAN = new Set(['JSON tidak sah']);

/** Daftar izin terhadap SATU event keluar: setiap kunci dan setiap teks harus anggota kelompok tertutup. */
const periksaEventKeluar = (event) => {
  periksaTepat(event, ['event_id', 'timestamp', 'platform', 'level', 'environment', 'release', 'transaction', 'tags', 'fingerprint', 'user', 'exception', 'debug_meta', 'breadcrumbs', 'sdk'], 'event');
  assert.match(event.event_id, /^[0-9a-f]{32}$/);
  assert.equal(event.platform, 'javascript');
  assert.ok(['fatal', 'error', 'warning', 'info', 'debug'].includes(event.level));
  assert.equal(event.environment, 'uji');
  assert.equal(event.release, RILIS);
  if (event.transaction !== undefined) assert.ok(RUTE.has(event.transaction), `transaction "${event.transaction}"`);
  if (event.tags) {
    periksaTepat(event.tags, ['rute', 'metode', 'jalur', 'status_http', 'kode_galat'], 'tags');
    if (event.tags.rute !== undefined) assert.ok(RUTE.has(event.tags.rute));
    if (event.tags.jalur !== undefined) assert.match(event.tags.jalur, POLA_JALUR);
    if (event.tags.kode_galat !== undefined) assert.ok(['PENYIMPANAN_GAGAL', KODE_TIDAK_DIKENAL].includes(event.tags.kode_galat));
    if (event.tags.metode !== undefined) assert.match(event.tags.metode, /^[A-Z]{3,7}$/);
    if (event.tags.status_http !== undefined) assert.ok(Number.isInteger(event.tags.status_http));
  }
  if (event.fingerprint) assert.ok(event.fingerprint.every((s) => /^(?:galat-api|[A-Z]{3,7}|\[luar\]|\/[a-z0-9:/-]+|\d{3})$/.test(s)), 'fingerprint');
  if (event.user) {
    periksaTepat(event.user, ['id', 'peran', 'sekolah_id'], 'user');
    assert.deepEqual(event.user, { id: UUID_PENGGUNA, peran: 'admin sekolah', sekolah_id: 31 });
  }
  for (const nilai of event.exception?.values ?? []) {
    periksaTepat(nilai, ['type', 'value', 'mechanism', 'stacktrace'], 'exception');
    assert.ok(JENIS_BOLEH.has(nilai.type), `jenis "${nilai.type}"`);
    const kerangka = pesanKerangka(nilai.value) === nilai.value || KERANGKA_TETAP_TAMBAHAN.has(nilai.value);
    const laporanApi = /^[A-Z]{3,7} \/[a-z0-9:/-]+ menjawab \d{3}$/.test(nilai.value) || /^[A-Z]{3,7} \[luar\] menjawab \d{3}$/.test(nilai.value);
    assert.ok(kerangka || laporanApi || nilai.value === '[pesan disaring]', `value "${nilai.value}"`);
    if (nilai.mechanism) {
      periksaTepat(nilai.mechanism, ['type', 'handled'], 'mechanism');
      assert.ok(MEKANISME_BOLEH.has(nilai.mechanism.type));
    }
    for (const bingkai of nilai.stacktrace?.frames ?? []) {
      periksaTepat(bingkai, ['filename', 'lineno', 'colno', 'in_app'], 'bingkai');
      assert.equal(bingkai.filename, BERKAS_APP);
    }
  }
  for (const jejak of event.breadcrumbs ?? []) {
    assert.ok(['navigation', 'api'].includes(jejak.category), `breadcrumb "${jejak.category}"`);
    periksaTepat(jejak, ['category', 'timestamp', 'data'], 'breadcrumb');
    if (jejak.category === 'navigation') {
      periksaTepat(jejak.data, ['to'], 'data navigasi');
      assert.ok(RUTE.has(jejak.data.to));
    } else {
      periksaTepat(jejak.data, ['method', 'path', 'status_code'], 'data api');
      assert.match(jejak.data.path, /^(?:\[luar\]|\/[a-z0-9:/-]+)$/);
    }
  }
  assert.equal(event.sdk.name, 'sentry.javascript.react');
  assert.deepEqual(event.sdk.settings, { infer_ip: 'never' });
  assert.deepEqual(Object.keys(event.sdk).sort(), ['name', 'settings', 'version']);
};

// ───────────────────────────── uji ─────────────────────────────
let utama;
let kendaliLepas;
const mutan = {};

// Penyusun sungguhan yang dirusak satu bagian saja; yang lain tetap benar.
const rusak = (ubah) => ({
  saringBreadcrumb,
  saringEvent: (event, petunjuk, izin) => {
    const hasil = saringEvent(event, petunjuk, izin);
    return ubah(hasil, event, petunjuk) ?? hasil;
  },
});

before(async () => {
  utama = await jalankanSkenario();
  kendaliLepas = await jalankanSkenario({
    penyaring: { saringEvent: (event) => event, saringBreadcrumb: (jejak) => jejak },
  });
  mutan.pesan = await jalankanSkenario({
    penyaring: rusak((hasil, event) => {
      hasil.exception = { values: (event.exception?.values ?? []).map((n) => ({ type: 'Error', value: n.value })) };
    }),
  });
  mutan.tumpukan = await jalankanSkenario({
    penyaring: rusak((hasil, event) => {
      hasil.exception = { values: (event.exception?.values ?? []).map((n) => ({ type: 'Error', value: 'x', stacktrace: n.stacktrace })) };
    }),
  });
  mutan.pengguna = await jalankanSkenario({ penyaring: rusak((hasil, event) => { hasil.user = event.user; }) });
  mutan.tambahan = await jalankanSkenario({
    penyaring: rusak((hasil, event) => { Object.assign(hasil, { extra: event.extra, contexts: event.contexts, tags: event.tags }); }),
  });
  mutan.alamat = await jalankanSkenario({ penyaring: rusak((hasil, event) => { hasil.request = event.request; hasil.transaction = event.transaction; }) });
  // Breadcrumb disaring dua kali (saat ditambahkan dan saat event disusun); keduanya dirusak sekaligus.
  mutan.jejak = await jalankanSkenario({
    penyaring: {
      saringBreadcrumb: (jejak) => jejak,
      saringEvent: (event, petunjuk, izin) => ({ ...saringEvent(event, petunjuk, izin), breadcrumbs: event.breadcrumbs }),
    },
  });
});

after(async () => { await Sentry.close(500); });

describe('kendali: skenario yang sama tanpa penyaring harus membocorkan', () => {
  it('penyaring pass-through: setiap umpan muncul pada muatan keluar (jalur umpan terjangkau)', () => {
    const muncul = new Set(umpanYangMuncul(kendaliLepas.amplop));
    const hilang = Object.entries(UMPAN).filter(([, nilai]) => !muncul.has(nilai)).map(([nama]) => nama);
    assert.deepEqual(hilang, [], `umpan tidak terjangkau skenario (uji tak bermakna): ${hilang.join(', ')}`);
  });

  it('daftar izin per event menolak muatan penyaring pass-through', () => {
    assert.throws(() => kejadianDari(kendaliLepas.amplop).forEach(periksaEventKeluar));
  });

  it('merusak satu bagian penyusun cukup untuk membuat uji gagal, per kelompok data', () => {
    const peta = {
      pesan: [UMPAN.sandi, UMPAN.nik, UMPAN.nama, UMPAN.email],
      tumpukan: [UMPAN.fungsiA, UMPAN.fungsiB, UMPAN.fungsiC],
      pengguna: [UMPAN.email],
      tambahan: [UMPAN.tambahan, UMPAN.telepon, UMPAN.catatan],
      alamat: [UMPAN.aktivasi, UMPAN.query],
      jejak: [UMPAN.console, UMPAN.targetKlik],
    };
    for (const [kelompok, daftar] of Object.entries(peta)) {
      const muncul = umpanYangMuncul(mutan[kelompok].amplop);
      assert.ok(daftar.some((u) => muncul.includes(u)), `mutan "${kelompok}" tidak tertangkap uji`);
      assert.throws(() => kejadianDari(mutan[kelompok].amplop).forEach(periksaEventKeluar), undefined, `mutan "${kelompok}" lolos daftar izin`);
    }
  });

  it('amplop mentah tanpa pembungkus transport (kendali butir) berisi umpan', async () => {
    const mentah = buatPerekam();
    const isi = [{ event_id: 'e' }, [[{ type: 'event' }, { message: KALIMAT_UMPAN }], [{ type: 'session' }, { did: UMPAN.email }]]];
    await mentah.transport({}).send(isi);
    assert.ok(umpanYangMuncul(mentah.amplop).includes(UMPAN.email));
    const terbungkus = buatPerekam();
    await hanyaGalat(terbungkus.transport, () => undefined)({}).send(isi);
    assert.deepEqual(terbungkus.amplop, []);
  });
});

describe('muatan keluar dari penyaring sebenarnya', () => {
  it('benar-benar ada (uji tidak lulus karena kosong)', () => {
    assert.ok(kejadianDari(utama.amplop).length >= 15, `hanya ${kejadianDari(utama.amplop).length} event`);
  });

  it('nihil dari seluruh umpan, dalam bentuk apa pun', () => {
    assert.deepEqual(umpanYangMuncul(utama.amplop), []);
  });

  it('setiap kunci dan setiap teks pada setiap event anggota daftar tertutup', () => {
    for (const event of kejadianDari(utama.amplop)) periksaEventKeluar(event);
  });

  it('kepala amplop dan butir hanya event: tanpa sesi, log, metrik, replay, umpan balik, lampiran, laporan klien, profil, atau jejak tracing', () => {
    for (const [kepala, butir] of utama.amplop) {
      assert.deepEqual(Object.keys(kepala).sort(), ['event_id', 'sdk', 'sent_at']);
      assert.deepEqual(Object.keys(kepala.sdk).sort(), ['name', 'version']);
      assert.deepEqual(butir.map(([h]) => h), butir.map(() => ({ type: 'event' })));
    }
  });

  it('medan yang diizinkan memang ada: jenis, pola rute, status, kode, rilis, peran, id, bingkai bundel', () => {
    const peristiwa = kejadianDari(utama.amplop);
    const api = peristiwa.filter((e) => e.exception?.values[0].type === 'GalatApi');
    assert.ok(api.length >= 2, 'galat API tidak terkirim');
    const sudah = api.find((e) => e.tags.status_http === 500);
    assert.equal(sudah.exception.values[0].value, 'POST /api/v1/admin-sekolah/siswa/:id menjawab 500');
    assert.deepEqual(sudah.tags, {
      rute: '/aktivasi/:token', metode: 'POST', jalur: '/api/v1/admin-sekolah/siswa/:id', status_http: 500, kode_galat: 'PENYIMPANAN_GAGAL',
    });
    const asing = api.find((e) => e.tags.status_http === 502);
    assert.equal(asing.tags.kode_galat, KODE_TIDAK_DIKENAL);
    // Segmen di luar kosakata API (di sini "gerbang" dan "kodeumpan") menjadi :id.
    assert.equal(asing.tags.jalur, '/api/v1/siswa/:id/:id/:id');
    assert.ok(api.some((e) => e.tags.jalur === '[luar]'), 'URL Cloudinary tidak menjadi [luar]');
    const render = peristiwa.find((e) => e.exception?.values[0].mechanism?.type === 'react_error_boundary');
    assert.deepEqual(render.user, { id: UUID_PENGGUNA, peran: 'admin sekolah', sekolah_id: 31 });
    assert.equal(render.transaction, '/aktivasi/:token');
    assert.equal(render.release, RILIS);
    assert.equal(render.environment, 'uji');
    assert.equal(render.exception.values[0].type, 'TypeError');
    assert.ok(render.exception.values[0].stacktrace.frames.length >= 1, 'bingkai bundel hilang seluruhnya');
    assert.ok(render.breadcrumbs.some((b) => b.category === 'navigation' && b.data.to === '/aktivasi/:token'));
    assert.ok(render.breadcrumbs.some((b) => b.category === 'api' && b.data.path === '/api/v1/admin-sekolah/siswa/:id' && b.data.method === 'POST'));
  });

  it('galat mesin berslot dinamis menjadi kerangka tetap', () => {
    const nilai = new Set(kejadianDari(utama.amplop).flatMap((e) => e.exception?.values.map((n) => n.value) ?? []));
    for (const diharapkan of [
      "Cannot read properties of undefined (reading '[nama]')",
      '[ekspresi] is not a function',
      '[nama] is not defined',
      'JSON tidak sah',
      'Invalid URL',
      "Failed to execute '[metode]' on '[antarmuka]'",
    ]) assert.ok(nilai.has(diharapkan), `kerangka "${diharapkan}" tidak ada`);
  });

  it('bingkai nyata tidak membawa nama fungsi, hanya nama berkas dari daftar tertutup', () => {
    const bingkai = kejadianDari(utama.amplop).flatMap((e) => e.exception?.values.flatMap((n) => n.stacktrace?.frames ?? []) ?? []);
    assert.ok(bingkai.length > 0);
    for (const satu of bingkai) assert.deepEqual(Object.keys(satu).filter((k) => !['filename', 'lineno', 'colno', 'in_app'].includes(k)), []);
    assert.ok(!/"(?:function|module|vars|abs_path|context_line|pre_context|post_context)"/.test(sebagaiTeks(utama.amplop)));
  });

  it('tanpa permintaan jaringan selain lewat transport; penyimpanan peramban tidak dibaca', () => {
    assert.deepEqual(utama.jaringan, []);
    assert.equal(utama.bacaanPenyimpanan, 0);
  });
});

describe('jalur yang melewati beforeSend', () => {
  const butirTipe = ['transaction', 'feedback', 'replay_event', 'profile', 'check_in', 'baru_di_sdk'];
  const kirimBertipe = () => butirTipe.forEach((type) => Sentry.captureEvent({
    type, message: KALIMAT_UMPAN, extra: UMPAN, request: { url: ALAMAT_AKTIVASI }, exception: { values: [{ type: 'Error', value: UMPAN.sandi }] },
    start_timestamp: Date.now() / 1000,
  }));

  it('kendali: SDK polos menerbitkan event bertipe tanpa memanggil beforeSend', async () => {
    const perekam = buatPerekam();
    let dipanggil = 0;
    bersihkanLingkup();
    Sentry.init({
      dsn: DSN_TIRUAN, defaultIntegrations: false, transport: perekam.transport, beforeSend: (event) => { dipanggil += 1; return event; },
    });
    kirimBertipe();
    await Sentry.flush(2000);
    await Sentry.close(500);
    assert.equal(dipanggil, 0, 'beforeSend ikut berjalan: kendali tak bermakna');
    assert.ok(sebagaiTeks(perekam.amplop).includes(UMPAN.sandi), 'tidak ada yang lolos tanpa beforeSend: kendali tak bermakna');
  });

  it('klien kami: semua event bertipe dibuang di transport, walau beforeSend tidak melihatnya', async () => {
    const perekam = buatPerekam();
    bersihkanLingkup();
    pasangKlien({ konfigurasi: { dsn: DSN_TIRUAN, lingkungan: 'uji', rilis: RILIS }, izin: {}, transport: perekam.transport });
    kirimBertipe();
    await Sentry.flush(2000);
    await Sentry.close(500);
    assert.deepEqual(perekam.amplop, []);
  });
});

describe('header jejak dan pengaturan SDK (tracing, replay, profiling mati)', () => {
  it('opsi klien: tanpa tracing, profiling, replay, umpan balik, laporan klien, PII, dan perambatan jejak', () => {
    const { opsi } = utama;
    assert.deepEqual(opsi.tracePropagationTargets, []);
    assert.equal(opsi.propagateTraceparent, false);
    for (const nama of ['tracesSampleRate', 'tracesSampler', 'profilesSampleRate', 'profilesSampler', 'profileSessionSampleRate',
      'replaysSessionSampleRate', 'replaysOnErrorSampleRate', 'tracePropagationTargets']) {
      const nilai = opsi[nama];
      assert.ok(nilai === undefined || nilai === 0 || (Array.isArray(nilai) && nilai.length === 0), `${nama} = ${String(nilai)}`);
    }
    assert.equal(opsi.sendDefaultPii, false);
    assert.equal(opsi.sendClientReports, false);
    assert.equal(opsi.defaultIntegrations, false);
    assert.equal(utama.spanMerekam, false);
  });

  it('kendali: dengan laju sampel tracing di atas 0 span merekam (uji span di atas bermakna)', async () => {
    bersihkanLingkup();
    Sentry.init({ dsn: DSN_TIRUAN, defaultIntegrations: false, tracesSampleRate: 1, transport: buatPerekam().transport });
    const merekam = Sentry.startSpan({ name: 'kendali' }, (span) => span.isRecording());
    await Sentry.close(500);
    assert.equal(merekam, true);
  });

  it('integrasi aktif hanya Dedupe: tanpa breadcrumb console/DOM/fetch/xhr/history, GlobalHandlers, HttpContext, LinkedErrors, FunctionToString, replay, umpan balik', () => {
    const nama = utama.opsi.integrations.map((i) => i.name);
    assert.deepEqual(nama, ['Dedupe']);
    for (const terlarang of ['Breadcrumbs', 'GlobalHandlers', 'HttpContext', 'LinkedErrors', 'FunctionToString', 'BrowserTracing',
      'Replay', 'Feedback', 'BrowserProfiling', 'BrowserSession', 'InboundFilters', 'ConversationId', 'Console']) {
      assert.ok(!nama.includes(terlarang), terlarang);
    }
  });

  it('klien HTTP tidak mendapat sentry-trace, baggage, atau traceparent, dan fetch global tidak dibungkus SDK', async () => {
    const galat = await klienHttp.get('/api/v1/konteks').catch((e) => e);
    const kunci = Object.keys(galat.config.headers.toJSON()).map((k) => k.toLowerCase());
    assert.deepEqual(kunci.filter((k) => ['sentry-trace', 'baggage', 'traceparent'].includes(k)), []);
    assert.deepEqual(utama.jaringan, []);
  });

  it('kendali: SDK dengan integrasi bawaan membungkus console dan membocorkannya', async () => {
    const perekam = buatPerekam();
    const senyap = console.log;
    console.log = () => {};
    const dasar = console.log;
    bersihkanLingkup();
    // Pengaturan bawaan SDK, yaitu yang berlaku bila `defaultIntegrations: false` dilepas.
    Sentry.init({ dsn: DSN_TIRUAN, transport: perekam.transport });
    try {
      assert.notEqual(console.log, dasar, 'integrasi tidak membungkus console: kendali tak bermakna');
      console.log(UMPAN.console);
      Sentry.captureException(new Error('x'));
      await Sentry.flush(2000);
    } finally {
      console.log = senyap;
      await Sentry.close(500);
    }
    assert.ok(sebagaiTeks(perekam.amplop).includes(UMPAN.console));
  });

  it('console tidak dibungkus oleh klien kami', () => {
    assert.equal(utama.konsolDiganti, false);
  });

  it('tidak ada integrasi, transport luring, replay, atau umpan balik di kode sumber aplikasi', () => {
    const akar = fileURLToPath(new URL('../../', import.meta.url));
    const berkas = readdirSync(akar, { recursive: true, withFileTypes: true })
      .filter((d) => d.isFile() && /\.(?:js|jsx)$/.test(d.name) && !/\.test\.js$/.test(d.name))
      .map((d) => `${d.parentPath}/${d.name}`);
    const pemakai = berkas.filter((b) => /@sentry\//.test(readFileSync(b, 'utf8')));
    assert.deepEqual(pemakai.map((b) => b.split('/src/').pop()), ['utils/telemetri/klienSentry.js']);
    const sumber = readFileSync(`${akar}utils/telemetri/klienSentry.js`, 'utf8').replace(/\/\/.*$/gm, '');
    for (const terlarang of ['replayIntegration', 'feedbackIntegration', 'browserTracingIntegration', 'browserProfilingIntegration',
      'makeOfflineTransport', 'captureFeedback', 'breadcrumbsIntegration', 'globalHandlersIntegration', 'httpContextIntegration',
      'linkedErrorsIntegration', 'functionToStringIntegration', 'getTraceData', 'continueTrace', 'startSpan', 'sendEnvelope', 'withScope',
      'setUser', 'setContext', 'setTag', 'setExtra', 'tracesSampleRate', 'replaysSessionSampleRate', 'profilesSampleRate']) {
      assert.ok(!sumber.includes(terlarang), `klienSentry.js menyebut ${terlarang}`);
    }
  });
});
