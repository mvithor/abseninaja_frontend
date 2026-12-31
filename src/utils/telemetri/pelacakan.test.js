// Uji luring pelacakan kinerja: SDK Sentry asli dengan `browserTracingIntegration`, peramban tiruan, transport palsu,
// data umpan karangan. Yang diperiksa seluruh amplop yang akan meninggalkan perangkat. Kendali negatif: amplop mentah
// buatan SDK (sebelum transport) direkam dari proses yang sama dan HARUS memuat umpan.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';

const UMPAN = {
  nis: '20249917',
  nisn: '0098877665',
  nama: 'Zulaikha-Umpanwati',
  email: 'umpan.murid@contoh-sekolah.sch.id',
  query: 'KueriUmpan',
  judul: 'JudulHalamanUmpan',
  teks: 'TeksElemenUmpan',
  pemilih: 'kelas-pemilih-umpan',
  token: 'tokenUmpanSangatRahasia9911',
  sumber: 's--TandaUmpan--',
};
const UUID = '550e8400-e29b-41d4-a716-446655440000';
// Id akun sengaja lain dari id pada jalur: event galat memang membawa id akun, rentang tidak boleh membawa id apa pun.
const UUID_PENGGUNA = '7c9e6679-7425-40de-944b-e07fc1f90ae7';
const ASAL = 'http://app.tiruan.test';
const API = 'http://api.tiruan.test';
const DSN = 'https://publik@sentry.tiruan.test/1';
const RILIS = 'abseninaja-web@0.1.0+abcdef123456';
const HEADER_JEJAK = ['sentry-trace', 'baggage', 'traceparent'];

// ───────────────────────────── peramban tiruan ─────────────────────────────
// Dipasang SEBELUM SDK diimpor: beberapa modul SDK membaca objek global saat diimpor.
const jendela = new EventTarget();
const pasang = (nama, nilai) => Object.defineProperty(globalThis, nama, { value: nilai, configurable: true, writable: true });

const lokasi = {};
const pindahkan = (alamat) => {
  const url = new URL(alamat, lokasi.href ?? ASAL);
  for (const kunci of ['href', 'origin', 'pathname', 'search', 'hash', 'host', 'protocol']) lokasi[kunci] = url[kunci];
};
pindahkan(`${ASAL}/siswa/${UUID}?cari=${UMPAN.query}#${UMPAN.nama}`);

const dokumen = new EventTarget();
Object.assign(dokumen, {
  readyState: 'complete', visibilityState: 'visible', title: UMPAN.judul, referrer: `${ASAL}/asal/${UMPAN.nama}`,
  querySelector: () => null, wasDiscarded: false, prerendering: false,
});

for (const nama of ['removeEventListener', 'dispatchEvent']) pasang(nama, jendela[nama].bind(jendela));
// `web-vitals` memfinalkan LCP hanya pada peristiwa masukan atau visibilitas yang `isTrusted`, seperti dari peramban.
const TEPERCAYA = new Set(['keydown', 'click', 'visibilitychange']);
pasang('addEventListener', (jenis, pendengar, opsi) => jendela.addEventListener(
  jenis,
  TEPERCAYA.has(jenis) ? (e) => pendengar({ type: e.type, isTrusted: true, timeStamp: e.timeStamp, target: e.target }) : pendengar,
  opsi,
));
pasang('window', globalThis);
pasang('document', dokumen);
pasang('location', lokasi);
pasang('history', {
  pushState: (_data, _judul, url) => pindahkan(url),
  replaceState: (_data, _judul, url) => pindahkan(url),
});
pasang('navigator', { userAgent: 'Mozilla/5.0 AgenUmpanPeramban', onLine: true, language: 'id-ID' });

const pengamat = [];
class PengamatTiruan {
  static supportedEntryTypes = ['largest-contentful-paint', 'layout-shift', 'event', 'first-input', 'navigation', 'resource', 'paint'];

  constructor(panggil) { this.panggil = panggil; this.jenis = new Set(); pengamat.push(this); }

  observe(opsi) { for (const jenis of opsi.entryTypes ?? [opsi.type]) this.jenis.add(jenis); }

  disconnect() { this.jenis.clear(); }

  takeRecords() { return []; }
}
pasang('PerformanceObserver', PengamatTiruan);
class PerformanceEventTiming {
  get interactionId() { return this.id_; }
}
pasang('PerformanceEventTiming', PerformanceEventTiming);

const terbit = async (jenis, entri) => {
  for (const satu of pengamat.filter((p) => p.jenis.has(jenis))) {
    satu.panggil({ getEntries: () => entri }, satu, {});
  }
  await new Promise((selesai) => { setTimeout(selesai, 20); });
};

const navigasi = { type: 'navigate', startTime: 0, responseStart: 1, activationStart: 0, name: lokasi.href, entryType: 'navigation' };
const entriAsli = performance.getEntriesByType.bind(performance);
performance.getEntriesByType = (jenis) => (jenis === 'navigation' ? [navigasi] : entriAsli(jenis));

const headerXhr = [];
const xhrTerkirim = [];
class XhrTiruan extends EventTarget {
  open(metode, url) { this.metode = metode; this.url = url; this.readyState = 1; }

  setRequestHeader(nama) { headerXhr.push(nama.toLowerCase()); }

  getAllResponseHeaders() { return ''; }

  getResponseHeader() { return null; }

  send() {
    xhrTerkirim.push(this.url);
    setTimeout(() => {
      this.readyState = 4;
      this.status = this.url.includes('gagal') ? 500 : 200;
      this.onreadystatechange?.();
      this.dispatchEvent(new Event('readystatechange'));
    }, 5);
  }
}
pasang('XMLHttpRequest', XhrTiruan);

const fetchTercatat = [];
const fetchAsli = globalThis.fetch;
pasang('fetch', async (...argumen) => { fetchTercatat.push(argumen); return new Response(null, { status: 200 }); });

// Elemen DOM dengan data umpan pada id, kelas, atribut, dan teks: semuanya dibaca SDK untuk menyusun pemilih.
const elemen = {
  nodeType: 1,
  tagName: 'BUTTON',
  id: UMPAN.nama,
  className: UMPAN.pemilih,
  textContent: UMPAN.teks,
  dataset: { sentryComponent: UMPAN.teks, sentryElement: UMPAN.teks },
  getAttribute: (atribut) => ({ 'aria-label': UMPAN.teks, type: 'button', name: UMPAN.email, title: UMPAN.judul, alt: UMPAN.teks })[atribut] ?? null,
  parentNode: null,
};

// ───────────────────────────── jalankan ─────────────────────────────
const amplop = [];
const mentah = [];
let Sentry;
let telemetri;
let inpSaatTersembunyi;

const tunggu = (ms) => new Promise((selesai) => { setTimeout(selesai, ms); });
const mintaXhr = async (metode, url) => {
  const xhr = new globalThis.XMLHttpRequest();
  xhr.open(metode, url);
  xhr.setRequestHeader('Authorization', `Bearer ${UMPAN.token}`);
  xhr.send(JSON.stringify(UMPAN));
  await tunggu(30);
};

before(async () => {
  Sentry = await import('@sentry/react');
  const { buatTelemetri, sambungkanAplikasi } = await import('./telemetri.js');
  const { pasangKlien } = await import('./klienSentry.js');
  const pelacakan = await import('./pelacakan.js');

  const transportPalsu = () => ({
    send: async (isi) => { amplop.push(JSON.parse(JSON.stringify(isi))); return { statusCode: 200 }; },
    flush: async () => true,
  });
  telemetri = buatTelemetri({
    konfigurasi: { dsn: DSN, lingkungan: 'uji', rilis: RILIS, lajuLacak: 1 },
    muatKlien: async () => ({ pasangKlien: (opsi) => pasangKlien({ ...opsi, transport: transportPalsu }) }),
    muatPelacakan: async () => pelacakan,
    peramban: { alamat: () => globalThis.location.pathname, daring: () => true },
  });
  sambungkanAplikasi({
    telemetri,
    target: new EventTarget(),
    store: { getState: () => ({ user: { isLoggedIn: true, userId: UUID_PENGGUNA, role: 'admin sekolah', name: UMPAN.nama, email: UMPAN.email } }), subscribe: () => {} },
    klienHttp: { interceptors: { response: { use: () => {} } } },
    cocokkanRute: (jalur) => {
      if (jalur.startsWith('/siswa/')) return '/siswa/:id';
      return jalur.startsWith('/guru/') ? '/guru/:id' : '/tidak-dikenal';
    },
    dekode: () => ({ sekolahId: 31 }),
    daftarRute: new Set(['/siswa/:id', '/guru/:id', '/tidak-dikenal']),
    berkas: new Map(),
  });
  await telemetri.siap();
  // Amplop buatan SDK sebelum disentuh transport: bahan kendali negatif.
  Sentry.getClient().on('beforeEnvelope', (isi) => { mentah.push(JSON.parse(JSON.stringify(isi))); });

  // Kode ceroboh: scope SDK diisi umpan.
  const lingkup = Sentry.getCurrentScope();
  lingkup.setUser({ id: UMPAN.nisn, email: UMPAN.email, username: UMPAN.nama, ip_address: '203.0.113.77' });
  lingkup.setAttributes({ nama: UMPAN.nama, judul: UMPAN.judul });
  lingkup.setContext('catatan', { isi: UMPAN.teks });

  // Muat halaman: panggilan API (XHR dan fetch), permintaan bukan API, dan rentang buatan tangan.
  await mintaXhr('post', `${API}/api/v1/admin-sekolah/siswa/${UMPAN.nisn}?cari=${UMPAN.query}`);
  await mintaXhr('GET', `${API}/socket.io/?token=${UMPAN.token}`);
  await globalThis.fetch(`${API}/api/v1/konteks?nama=${UMPAN.nama}`, { headers: { Accept: 'application/json' } });
  for (const op of ['db.query', 'ui.action.click', 'resource.img', 'mark']) {
    Sentry.startInactiveSpan({ name: `${UMPAN.nama} ${UMPAN.teks}`, op, attributes: { 'url.full': `${ASAL}/${UMPAN.sumber}` } }).end();
  }

  // Web vitals.
  const kini = performance.now();
  // CLS baru diamati sesudah first contentful paint.
  await terbit('paint', [{ entryType: 'paint', name: 'first-contentful-paint', startTime: kini }]);
  await terbit('largest-contentful-paint', [{
    entryType: 'largest-contentful-paint', name: '', startTime: kini, renderTime: kini, loadTime: kini, size: 1234,
    id: UMPAN.nis, url: `https://res.cloudinary.com/demo/${UMPAN.sumber}/${UMPAN.nama}.jpg?${UMPAN.query}`, element: elemen,
  }]);
  await terbit('layout-shift', [{
    entryType: 'layout-shift', name: '', startTime: kini, value: 0.25, hadRecentInput: false, sources: [{ node: elemen }],
  }]);
  const interaksi = Object.assign(new PerformanceEventTiming(), {
    entryType: 'event', name: 'click', startTime: performance.now(), duration: 120, processingStart: performance.now(),
    processingEnd: performance.now(), target: elemen, id_: 7001,
  });
  await terbit('event', [interaksi]);
  await tunggu(1300);

  // Pindah halaman: LCP dan CLS dilaporkan, lalu panggilan API pada halaman baru.
  globalThis.history.pushState({}, '', `/guru/${UMPAN.nama}-${UMPAN.nis}?cari=${UMPAN.query}`);
  await mintaXhr('GET', `${API}/api/v1/admin-sekolah/guru/gagal/${UMPAN.nis}`);
  // Interaksi lebih lambat di halaman kedua: nilai INP dan halamannya harus mengikuti interaksi ini.
  await tunggu(50);
  await terbit('event', [Object.assign(new PerformanceEventTiming(), {
    entryType: 'event', name: 'click', startTime: performance.now(), duration: 200, processingStart: performance.now(),
    processingEnd: performance.now(), target: elemen, id_: 7002,
  })]);
  await tunggu(1500);
  // Panggilan sesudah rentang halaman selesai: menjadi segmennya sendiri.
  await mintaXhr('DELETE', `${API}/api/v1/admin-sekolah/kelas/${UUID}`);

  // Halaman disembunyikan: INP dilaporkan dan penyangga dikosongkan.
  dokumen.visibilityState = 'hidden';
  dokumen.dispatchEvent(new Event('visibilitychange'));
  jendela.dispatchEvent(new Event('visibilitychange'));
  // Lebih pendek dari jeda pengosongan SDK (500 ms): INP harus sudah keluar tanpa menunggu `pagehide`.
  await tunggu(50);
  inpSaatTersembunyi = dariOp('ui.interaction.click').length;
  telemetri.tangkap(new TypeError(`${UMPAN.nama} gagal`), { mekanisme: 'generic' });
  jendela.dispatchEvent(new Event('pagehide'));
  await tunggu(800);
  await Sentry.flush(3000);
});

after(async () => {
  await Sentry.close(500);
  pasang('fetch', fetchAsli);
});

const butir = (daftar) => daftar.flatMap(([, isi]) => isi);
const rentang = () => butir(amplop).filter(([kepala]) => kepala.type === 'span').flatMap(([, muatan]) => muatan.items);
const dariOp = (op) => rentang().filter((r) => r.attributes['sentry.op'].value === op);

describe('pelacakan: kendali negatif', () => {
  it('amplop mentah SDK memang memuat umpan, jadi ketiadaannya di bawah adalah hasil penyaring', () => {
    const teks = JSON.stringify(mentah);
    // Query tidak diperiksa di sini: SDK sendiri sudah menyamarkannya (`urlQueryParams: false`).
    for (const nama of ['nisn', 'nama', 'email', 'judul', 'pemilih', 'teks', 'sumber']) {
      assert.ok(teks.includes(UMPAN[nama]), `umpan "${nama}" tidak sampai ke SDK: uji tak bermakna`);
    }
    for (const potongan of [UUID, 'AgenUmpanPeramban', 'browser.web_vital.cls.source.1']) assert.ok(teks.includes(potongan), potongan);
  });
});

describe('pelacakan: muatan keluar', () => {
  it('memuat muat halaman, pindah halaman, panggilan API, LCP, CLS, dan INP', () => {
    assert.deepEqual(dariOp('pageload').map((r) => r.name), ['/siswa/:id']);
    assert.deepEqual(dariOp('navigation').map((r) => r.name), ['/guru/:id']);
    assert.deepEqual(dariOp('http.client').map((r) => r.name).sort(), [
      'DELETE /api/v1/admin-sekolah/kelas/:id',
      'GET /api/v1/admin-sekolah/guru/:id/:id',
      'GET /api/v1/konteks',
      'POST /api/v1/admin-sekolah/siswa/:id',
    ]);
    const [lcp] = dariOp('ui.webvital.lcp');
    const [cls] = dariOp('ui.webvital.cls');
    const [inp] = dariOp('ui.interaction.click');
    assert.equal(lcp.name, 'Largest contentful paint');
    assert.ok(lcp.attributes['browser.web_vital.lcp.value'].value > 0);
    assert.equal(cls.name, 'Layout shift');
    assert.equal(cls.attributes['browser.web_vital.cls.value'].value, 0.25);
    assert.equal(inp.name, 'Click');
    assert.equal(inp.attributes['browser.web_vital.inp.value'].value, 200);
    // Satu nilai per web vital: LCP dan CLS milik halaman yang dimuat, INP milik halaman tempat interaksinya.
    for (const op of ['ui.webvital.lcp', 'ui.webvital.cls', 'ui.interaction.click']) assert.equal(dariOp(op).length, 1, op);
    assert.equal(lcp.attributes['sentry.segment.name'].value, '/siswa/:id');
    assert.equal(cls.attributes['sentry.segment.name'].value, '/siswa/:id');
    assert.equal(inp.attributes['sentry.segment.name'].value, '/guru/:id');
  });

  it('nihil dari data umpan, alamat asli, id dari jalur, dan user agent', () => {
    const teks = JSON.stringify(amplop);
    for (const [nama, nilai] of Object.entries(UMPAN)) assert.ok(!teks.includes(nilai), `umpan "${nama}" bocor`);
    assert.ok(!JSON.stringify(rentang()).includes(UUID_PENGGUNA), 'rentang membawa id akun');
    for (const potongan of [UUID, 'Zulaikha', 'tiruan.test/siswa', 'app.tiruan.test', 'api.tiruan.test', 'cloudinary', 'BUTTON', 'button',
      'AgenUmpanPeramban', 'Bearer', 'socket.io', '203.0.113.77', 'http://']) {
      assert.ok(!teks.includes(potongan), `potongan "${potongan}" bocor`);
    }
  });

  it('INP sudah keluar saat halaman disembunyikan', () => {
    assert.equal(inpSaatTersembunyi, 1);
  });

  it('galat tetap terkirim sebagai butir "event" tanpa konteks jejak', () => {
    const galat = butir(amplop).filter(([kepala]) => kepala.type === 'event');
    assert.equal(galat.length, 1);
    assert.equal(galat[0][1].contexts, undefined);
    assert.equal(galat[0][1].transaction, '/guru/:id');
  });

  it('selain "event" hanya butir "span", dengan kepala amplop, kepala butir, dan muatan yang disusun ulang', () => {
    const amplopRentang = amplop.filter(([, isi]) => isi[0][0].type !== 'event');
    assert.ok(amplopRentang.length > 0);
    for (const [kepala, isi] of amplopRentang) {
      assert.deepEqual(Object.keys(kepala).sort(), ['sdk', 'sent_at', 'trace']);
      assert.deepEqual(Object.keys(kepala.trace).sort(), ['environment', 'public_key', 'release', 'sample_rate', 'sampled', 'trace_id']);
      assert.equal(kepala.trace.public_key, 'publik');
      assert.equal(isi.length, 1);
      const [[kepalaButir, muatan]] = isi;
      assert.deepEqual(Object.keys(kepalaButir).sort(), ['content_type', 'item_count', 'type']);
      assert.equal(kepalaButir.type, 'span');
      assert.equal(kepalaButir.item_count, muatan.items.length);
      assert.deepEqual(Object.keys(muatan).sort(), ['ingest_settings', 'items', 'version']);
      assert.deepEqual(muatan.ingest_settings, { infer_ip: 'never', infer_user_agent: 'never' });
      for (const satu of muatan.items) assert.equal(satu.trace_id, kepala.trace.trace_id);
    }
  });

  it('setiap rentang hanya berisi medan dan atribut yang diizinkan', () => {
    const medan = new Set([
      'trace_id', 'span_id', 'parent_span_id', 'name', 'start_timestamp', 'end_timestamp', 'status', 'is_segment', 'attributes',
    ]);
    const atribut = new Set([
      'sentry.op', 'sentry.origin', 'sentry.segment.name', 'sentry.segment.name.source', 'sentry.segment.id',
      'sentry.exclusive_time', 'sentry.sample_rate', 'sentry.trace_lifecycle', 'sentry.sdk.name', 'sentry.sdk.version',
      'sentry.release', 'sentry.environment', 'sentry.pageload.span_id', 'http.request.method', 'http.response.status_code',
      'browser.web_vital.lcp.value', 'browser.web_vital.cls.value', 'browser.web_vital.inp.value',
    ]);
    for (const satu of rentang()) {
      assert.deepEqual(Object.keys(satu).filter((k) => !medan.has(k)), []);
      assert.deepEqual(Object.keys(satu.attributes).filter((k) => !atribut.has(k)), []);
      for (const nilai of Object.values(satu.attributes)) assert.deepEqual(Object.keys(nilai).sort(), ['type', 'value']);
    }
    assert.equal(dariOp('http.client').find((r) => r.name.startsWith('GET /api/v1/admin-sekolah/guru')).status, 'error');
  });

  it('tidak ada header sentry-trace, baggage, atau traceparent pada permintaan mana pun', () => {
    assert.equal(xhrTerkirim.length, 4);
    assert.ok(headerXhr.includes('authorization'), 'kendali: header yang dipasang aplikasi tercatat');
    assert.deepEqual(headerXhr.filter((h) => HEADER_JEJAK.includes(h)), []);
    assert.equal(fetchTercatat.length, 1, 'kendali: hanya fetch buatan uji, tanpa permintaan tambahan');
    const header = Object.keys(Object.fromEntries(new Headers(fetchTercatat[0][1]?.headers)));
    assert.deepEqual(header, ['accept']);
  });
});
