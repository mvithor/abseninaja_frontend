// Pelacakan kinerja: waktu muat dan pindah halaman, web vitals (LCP, INP, CLS), dan lama panggilan API.
// Dimuat lewat impor dinamis hanya bila laju `VITE_SENTRY_TRACES_SAMPLE_RATE` > 0. Integrasi SDK mengumpulkan jauh lebih
// banyak daripada yang boleh keluar; yang menentukan isi kiriman adalah `saringRentang.js` pada transport.

import { browserTracingIntegration, spanToJSON } from '@sentry/react';
import { RUTE_TIDAK_DIKENAL } from './polaRute.js';
import { saringJalurApi } from './saring.js';
import { susunAmplopRentang } from './saringRentang.js';

const RIWAYAT_MAKS = 50;

export function siapkanPelacakan({ konfigurasi, izin, sdk, rute }) {
  // Pola rute tiap muat atau pindah halaman beserta waktu mulainya, untuk web vitals yang dilaporkan belakangan.
  const riwayat = [];
  const ruteSaat = (detik) => riwayat.findLast(([mulai]) => mulai <= detik)?.[1];

  // SDK membuka rentang pindah halaman SEBELUM `history.pushState` dijalankan, jadi `location` masih halaman asal.
  // Alamat tujuan hanya disimpan sampai rentangnya diberi nama.
  let tujuan;

  const dasar = browserTracingIntegration({
    // Nama rentang halaman sejak awal berupa pola rute, bukan `location.pathname`.
    beforeStartSpan: (opsi) => {
      const jalur = tujuan;
      tujuan = undefined;
      return { ...opsi, name: rute?.(jalur) ?? RUTE_TIDAK_DIKENAL };
    },
    shouldCreateSpanForRequest: (alamat) => saringJalurApi(alamat) !== '[luar]',
    instrumentBfcacheRestore: false,
    enableLongTask: false,
    enableLongAnimationFrame: false,
    enableHTTPTimings: false,
    linkPreviousTrace: 'off',
  });

  const integrasi = {
    ...dasar,
    setup(client) {
      client.on('beforeStartNavigationSpan', (_opsi, { url } = {}) => {
        tujuan = url ? new URL(url, globalThis.location.origin).pathname : undefined;
      });
      client.on('spanStart', (span) => {
        const { attributes, name, description, start_timestamp: mulai } = spanToJSON(span);
        if (!['pageload', 'navigation', 'navigation.redirect'].includes(attributes?.['sentry.op'])) return;
        riwayat.push([mulai, name ?? description]);
        if (riwayat.length > RIWAYAT_MAKS) riwayat.shift();
      });
      dasar.setup?.(client);
    },
  };

  const konteks = {
    izin, sdk, laju: konfigurasi.lajuLacak, ruteSaat, kunciPublik: new URL(konfigurasi.dsn).username,
  };

  return { integrasi, susunRentang: (butir) => susunAmplopRentang(butir, konteks) };
}
