// Laju 0: potongan pelacakan tidak dimuat, integrasinya tidak dipasang, tidak ada pembungkusan XHR atau riwayat, dan tidak
// ada rentang yang keluar. Berkas terpisah agar objek global benar-benar belum disentuh SDK.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as Sentry from '@sentry/react';
import { bacaKonfigurasi } from './konfigurasi.js';
import { pasangKlien } from './klienSentry.js';
import { siapkanPelacakan } from './pelacakan.js';
import { buatTelemetri } from './telemetri.js';

class XhrTiruan { open() {} send() {} setRequestHeader() {} }
const bukaAsli = XhrTiruan.prototype.open;
const sebelumnya = globalThis.XMLHttpRequest;
globalThis.XMLHttpRequest = XhrTiruan;
after(async () => {
  await Sentry.close(500);
  if (sebelumnya === undefined) delete globalThis.XMLHttpRequest;
  else globalThis.XMLHttpRequest = sebelumnya;
});

describe('laju 0', () => {
  it('perilakunya sama dengan sebelum ada pelacakan, sekalipun potongan pelacakan tersedia', async () => {
    const amplop = [];
    let dimuat = 0;
    let opsiKlien;
    const telemetri = buatTelemetri({
      konfigurasi: bacaKonfigurasi({ VITE_SENTRY_DSN: 'https://publik@sentry.tiruan.test/1', VITE_SENTRY_TRACES_SAMPLE_RATE: '0' }),
      muatKlien: async () => ({
        pasangKlien: (opsi) => {
          opsiKlien = opsi;
          return pasangKlien({ ...opsi, transport: () => ({ send: async (isi) => { amplop.push(isi); return {}; }, flush: async () => true }) });
        },
      }),
      muatPelacakan: async () => { dimuat += 1; return { siapkanPelacakan }; },
    });
    telemetri.mulai();
    await telemetri.siap();
    Sentry.startInactiveSpan({ name: 'UmpanRentang', op: 'pageload', forceTransaction: true }).end();
    await Sentry.flush(2000);

    assert.equal(dimuat, 0);
    assert.deepEqual(Object.keys(opsiKlien).sort(), ['izin', 'konfigurasi']);
    const opsi = Sentry.getClient().getOptions();
    assert.equal('tracesSampleRate' in opsi, false);
    assert.equal(Sentry.getClient().getIntegrationByName('BrowserTracing'), undefined);
    assert.equal(Sentry.getClient().getIntegrationByName('WebVitals'), undefined);
    assert.equal(XhrTiruan.prototype.open, bukaAsli);
    assert.deepEqual(amplop, []);
  });

  it('potongan pelacakan yang gagal dimuat tidak mematikan pencatatan galat', async () => {
    const terkirim = [];
    const telemetri = buatTelemetri({
      konfigurasi: { dsn: 'https://publik@sentry.tiruan.test/1', lingkungan: 'uji', lajuLacak: 1 },
      muatKlien: async () => ({ pasangKlien: () => ({ kirim: (galat) => terkirim.push(galat), jejak: () => {}, kosongkanJejak: () => {} }) }),
      muatPelacakan: async () => { throw new Error('potongan hilang'); },
    });
    telemetri.mulai();
    telemetri.tangkap(new TypeError('x'));
    await telemetri.siap();
    assert.equal(terkirim.length, 1);
  });
});
