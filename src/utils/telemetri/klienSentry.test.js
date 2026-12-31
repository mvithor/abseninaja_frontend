// Gerbang terakhir sebelum data meninggalkan perangkat: penyaring yang rusak harus berarti tidak ada yang
// keluar, dan pembungkus transport hanya meneruskan medan yang disebutnya.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Sentry from '@sentry/react';
import { hanyaGalat, pasangKlien } from './klienSentry.js';

const UMPAN = 'ZulaikhaUmpanwati';

describe('penyaring yang melempar', () => {
  const amplop = [];
  const panggilan = { event: 0, jejak: 0 };
  let klien;

  before(() => {
    klien = pasangKlien({
      konfigurasi: { dsn: 'https://publik@sentry.tiruan.test/1', lingkungan: 'uji' },
      transport: () => ({
        send: async (isi) => { amplop.push(isi); return { statusCode: 200 }; },
        flush: async () => true,
      }),
      penyaring: {
        saringEvent: () => { panggilan.event += 1; throw new Error('penyaring rusak'); },
        saringBreadcrumb: () => { panggilan.jejak += 1; throw new Error('penyaring rusak'); },
      },
    });
  });

  after(async () => { await Sentry.close(500); });

  it('beforeSend: nol amplop keluar, tidak pernah mentah', async () => {
    klien.kirim(new Error(UMPAN), { mekanisme: 'generic', ditangani: true });
    Sentry.captureException(new Error(UMPAN));
    Sentry.captureEvent({ message: UMPAN, extra: { UMPAN } });
    await Sentry.flush(2000);
    assert.ok(panggilan.event >= 3, 'penyaring tidak dipanggil');
    assert.deepEqual(amplop, []);
  });

  it('beforeBreadcrumb: jejak dibuang, tidak disimpan mentah', () => {
    klien.jejak({ category: 'api', message: UMPAN });
    Sentry.addBreadcrumb({ category: 'console', message: UMPAN });
    assert.equal(panggilan.jejak, 2);
    for (const lingkup of [Sentry.getCurrentScope(), Sentry.getIsolationScope(), Sentry.getGlobalScope()]) {
      assert.deepEqual(lingkup.getScopeData().breadcrumbs, []);
    }
  });
});

describe('hanyaGalat', () => {
  const susun = (susunanDari, susunRentang) => {
    const terkirim = [];
    const transport = hanyaGalat(() => ({
      send: async (isi) => { terkirim.push(isi); return {}; },
      flush: async () => true,
    }), susunanDari, susunRentang)({});
    return { terkirim, transport };
  };
  const SDK = { name: 'sentry.javascript.react', version: Sentry.SDK_VERSION };
  const kirimanSah = (event) => [
    { event_id: event.event_id, sdk: SDK },
    [[{ type: 'event' }, { ...event, sdk: { ...SDK, settings: { infer_ip: 'never' } } }]],
  ];
  /** Waktu kirim ditulis transport sendiri: diperiksa bentuknya, lalu dipisahkan dari pembandingan. */
  const tanpaWaktuKirim = (terkirim) => terkirim.map(([{ sent_at, ...kepala }, butir]) => {
    assert.match(sent_at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    return [kepala, butir];
  });

  it('kepala amplop dan kepala butir hanya memuat kunci yang disebut', async () => {
    const asli = { mentah: UMPAN };
    const { terkirim, transport } = susun((isi) => (isi === asli ? { event_id: 'e' } : undefined));
    await transport.send([
      {
        event_id: UMPAN, sent_at: UMPAN, dsn: UMPAN, trace: { transaction: UMPAN, public_key: 'k' }, [UMPAN]: UMPAN,
        sdk: { name: UMPAN, version: UMPAN, settings: { [UMPAN]: UMPAN } },
      },
      [[{ type: 'event', filename: UMPAN }, asli]],
    ]);
    assert.deepEqual(tanpaWaktuKirim(terkirim), [kirimanSah({ event_id: 'e' })]);
  });

  it('butir selain "event" dan event yang bukan susunan penyusun dibuang; tanpa sisa, amplop tidak dikirim', async () => {
    const sah = { a: 1 };
    const { terkirim, transport } = susun((isi) => (isi === sah ? { event_id: 'e' } : undefined));
    await transport.send([{}, [[{ type: 'session' }, sah], [{ type: 'attachment' }, sah], [{ type: 'event' }, { a: 1 }]]]);
    assert.deepEqual(terkirim, []);
    await transport.send([{}, [[{ type: 'client_report' }, UMPAN], [{ type: 'event' }, sah]]]);
    assert.deepEqual(tanpaWaktuKirim(terkirim), [kirimanSah({ event_id: 'e' })]);
  });

  it('tanpa daftar susunan tidak ada yang keluar', async () => {
    const { terkirim, transport } = susun(undefined);
    await transport.send([{}, [[{ type: 'event' }, { event_id: 'e' }]]]);
    assert.deepEqual(terkirim, []);
  });

  // Penyaring yang melempar berarti amplop dibuang. `send` boleh ikut melempar (SDK menangkapnya) atau diam saja;
  // yang diuji hanya bahwa transport asli tidak dipanggil.
  const kirimAbaikanGalat = async (transport, amplop) => {
    try { await transport.send(amplop); } catch { /* yang diperiksa: apa yang keluar */ }
  };
  const rusak = () => { let panggilan = 0; return { jumlah: () => panggilan, lempar: () => { panggilan += 1; throw new Error('penyaring rusak'); } }; };

  it('penyusun rentang yang melempar: butir mentah tidak diteruskan', async () => {
    const penyusun = rusak();
    const { terkirim, transport } = susun(undefined, penyusun.lempar);
    await kirimAbaikanGalat(transport, [{ trace: { transaction: UMPAN } }, [[{ type: 'span' }, { items: [{ name: UMPAN }] }]]]);
    assert.equal(penyusun.jumlah(), 1, 'penyusun rentang tidak dipanggil: uji tak bermakna');
    assert.deepEqual(terkirim, []);
  });

  it('daftar susunan yang melempar: event mentah tidak diteruskan', async () => {
    const daftar = rusak();
    const { terkirim, transport } = susun(daftar.lempar);
    await kirimAbaikanGalat(transport, [{}, [[{ type: 'event' }, { event_id: UMPAN, message: UMPAN }]]]);
    assert.equal(daftar.jumlah(), 1, 'daftar susunan tidak dipanggil: uji tak bermakna');
    assert.deepEqual(terkirim, []);
  });
});

// Pengiriman ke Sentry tidak membawa asal situs dan kredensial. `fetch` global diganti tiruan: tanpa jaringan.
describe('opsi pengiriman (transport)', () => {
  const DSN = 'https://publik@sentry.tiruan.test/1';
  const KONFIGURASI = { dsn: DSN, lingkungan: 'uji', rilis: 'abseninaja-web@0.1.0+abcdef123456' };
  let fetchAsli;
  let permintaan;

  before(() => {
    fetchAsli = globalThis.fetch;
    permintaan = [];
    globalThis.fetch = async (alamat, opsi) => { permintaan.push({ alamat, opsi }); return new Response('{}', { status: 200 }); };
  });
  after(() => { globalThis.fetch = fetchAsli; });

  /** Menjalankan `pasang` (memasang klien dan menangkap satu galat), lalu mengembalikan permintaan fetch ke host Sentry. */
  const kirimSatu = async (pasang) => {
    permintaan.length = 0;
    pasang();
    await Sentry.flush(2000);
    await Sentry.close(500);
    return permintaan.filter((p) => String(p.alamat).startsWith('https://sentry.tiruan.test/'));
  };

  it('transport menerima fetchOptions: tanpa Referer dan tanpa kredensial', async () => {
    let diterima;
    pasangKlien({
      konfigurasi: KONFIGURASI,
      izin: {},
      transport: (opsi) => { diterima = opsi; return { send: async () => ({ statusCode: 200 }), flush: async () => true }; },
    });
    await Sentry.close(500);
    assert.deepEqual(diterima.fetchOptions, { referrerPolicy: 'no-referrer', credentials: 'omit' });
  });

  it('permintaan fetch ke Sentry memakai referrerPolicy no-referrer dan credentials omit', async () => {
    const [kirim, ...sisa] = await kirimSatu(() => {
      pasangKlien({ konfigurasi: KONFIGURASI, izin: {} }).kirim(new Error(UMPAN), { mekanisme: 'generic', ditangani: true });
    });
    assert.deepEqual(sisa, []);
    assert.ok(kirim, 'tidak ada permintaan ke Sentry: uji tak bermakna');
    assert.equal(kirim.opsi.method, 'POST');
    assert.equal(kirim.opsi.referrerPolicy, 'no-referrer');
    assert.equal(kirim.opsi.credentials, 'omit');
  });

  it('environment keluar dari konfigurasi dan hanya bila anggota daftar tertutup', async () => {
    const lingkunganKeluar = async (lingkungan, dariEvent) => {
      const terkirim = [];
      pasangKlien({
        konfigurasi: { ...KONFIGURASI, lingkungan },
        izin: {},
        transport: () => ({ send: async (isi) => { terkirim.push(isi); return { statusCode: 200 }; }, flush: async () => true }),
      });
      Sentry.captureEvent({ environment: dariEvent, exception: { values: [{ type: 'Error', value: 'x' }] } });
      await Sentry.flush(2000);
      await Sentry.close(500);
      assert.equal(terkirim.length, 1, 'event tidak terkirim: uji tak bermakna');
      return terkirim[0][1][0][1].environment;
    };
    assert.equal(await lingkunganKeluar('production', UMPAN), 'production');
    assert.equal(await lingkunganKeluar('uji', 'production'), 'uji');
    assert.equal(await lingkunganKeluar(UMPAN, 'uji'), undefined);
    assert.equal(await lingkunganKeluar(undefined, 'uji'), undefined);
  });

  it('kendali: tanpa opsi, bawaan SDK adalah referrerPolicy strict-origin dan tanpa credentials', async () => {
    const [kirim] = await kirimSatu(() => {
      Sentry.init({ dsn: DSN, defaultIntegrations: false });
      Sentry.captureException(new Error(UMPAN));
    });
    assert.ok(kirim, 'tidak ada permintaan ke Sentry: kendali tak bermakna');
    assert.equal(kirim.opsi.referrerPolicy, 'strict-origin');
    assert.equal(kirim.opsi.credentials, undefined);
  });
});
