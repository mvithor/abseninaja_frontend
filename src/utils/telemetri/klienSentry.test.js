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
  const susun = (susunanDari) => {
    const terkirim = [];
    const transport = hanyaGalat(() => ({
      send: async (isi) => { terkirim.push(isi); return {}; },
      flush: async () => true,
    }), susunanDari)({});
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
});
