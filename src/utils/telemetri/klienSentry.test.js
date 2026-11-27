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
  const susun = () => {
    const terkirim = [];
    const transport = hanyaGalat(() => ({
      send: async (isi) => { terkirim.push(isi); return {}; },
      flush: async () => true,
    }))({});
    return { terkirim, transport };
  };

  it('kepala amplop dan kepala butir hanya memuat kunci yang disebut', async () => {
    const { terkirim, transport } = susun();
    await transport.send([
      {
        event_id: 'e', sent_at: 's', dsn: UMPAN, trace: { transaction: UMPAN, public_key: 'k' }, [UMPAN]: UMPAN,
        sdk: { name: 'n', version: 'v', settings: { [UMPAN]: UMPAN } },
      },
      [[{ type: 'event', filename: UMPAN }, { event_id: 'e' }]],
    ]);
    assert.deepEqual(terkirim, [[
      { event_id: 'e', sent_at: 's', sdk: { name: 'n', version: 'v' } },
      [[{ type: 'event' }, { event_id: 'e' }]],
    ]]);
  });

  it('butir selain "event" dibuang; amplop tanpa event tidak dikirim', async () => {
    const { terkirim, transport } = susun();
    await transport.send([{}, [[{ type: 'session' }, { [UMPAN]: UMPAN }], [{ type: 'attachment' }, UMPAN]]]);
    assert.deepEqual(terkirim, []);
    await transport.send([{}, [[{ type: 'client_report' }, UMPAN], [{ type: 'event' }, { a: 1 }]]]);
    assert.deepEqual(terkirim[0][1], [[{ type: 'event' }, { a: 1 }]]);
  });
});
