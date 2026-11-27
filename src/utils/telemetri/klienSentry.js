// Satu-satunya modul yang mengimpor SDK Sentry; dimuat lewat impor dinamis hanya bila DSN terisi.
// Galat saja: semua integrasi bawaan mati (tracing, replay, profiling, breadcrumb console/DOM/fetch/XHR, sesi,
// penangkap global). Penangkapan dilakukan aplikasi sendiri (`telemetri.js`).

import {
  addBreadcrumb, captureException, dedupeIntegration, init, makeFetchTransport,
} from '@sentry/react';
import { KODE_GALAT_DIKENAL } from './kosakataKode.js';
import { saringBreadcrumb, saringEvent } from './saring.js';

// Pada SDK 11 pengumpulan data bawaan MENYALA bila tidak disebut; semuanya dimatikan di sini.
const TANPA_DATA = Object.freeze({
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 0,
});

// Lapis kedua sesudah penyaring: apa pun yang dibuat SDK, hanya butir "event" yang boleh keluar. Kepala amplop
// dan kepala butir disusun ulang, sehingga konteks tracing, DSN, atau kunci lain tidak ikut.
export const hanyaGalat = (buatTransport) => (opsi) => {
  const asli = buatTransport(opsi);
  return {
    send: (amplop) => {
      const [kepala, butir] = amplop;
      const galat = butir
        .filter(([kepalaButir]) => kepalaButir.type === 'event')
        .map(([, isi]) => [{ type: 'event' }, isi]);
      if (galat.length === 0) return Promise.resolve({});
      const { event_id, sent_at, sdk } = kepala;
      return asli.send([{ event_id, sent_at, sdk: sdk && { name: sdk.name, version: sdk.version } }, galat]);
    },
    flush: (batas) => asli.flush(batas),
  };
};

const PENYARING = Object.freeze({ saringEvent, saringBreadcrumb });

export function pasangKlien({
  konfigurasi, izin, transport = makeFetchTransport, penyaring = PENYARING,
}) {
  const daftarIzin = { ...izin, kode: KODE_GALAT_DIKENAL, rilis: konfigurasi.rilis };
  init({
    dsn: konfigurasi.dsn,
    environment: konfigurasi.lingkungan,
    release: konfigurasi.rilis,
    defaultIntegrations: false,
    integrations: [dedupeIntegration()],
    sendDefaultPii: false,
    dataCollection: TANPA_DATA,
    sendClientReports: false,
    // Kosong: `sentry-trace` dan `baggage` tidak pernah ditempelkan.
    tracePropagationTargets: [],
    propagateTraceparent: false,
    enhanceFetchErrorMessages: false,
    maxBreadcrumbs: 20,
    transport: hanyaGalat(transport),
    // Penyaring yang melempar berarti event atau jejak dibuang, tidak pernah terkirim mentah.
    beforeSend: (event, petunjuk) => {
      try {
        if (petunjuk) petunjuk.attachments = [];
        return penyaring.saringEvent(event, petunjuk?.data, daftarIzin);
      } catch {
        return null;
      }
    },
    beforeBreadcrumb: (jejak) => {
      try {
        return penyaring.saringBreadcrumb(jejak, daftarIzin);
      } catch {
        return null;
      }
    },
    beforeSendLog: () => null,
    beforeSendMetric: () => null,
  });

  return {
    kirim: (galat, { mekanisme, ditangani, ...data }) => {
      captureException(galat, { mechanism: { type: mekanisme, handled: ditangani }, data });
    },
    jejak: (jejak) => addBreadcrumb(jejak),
  };
}
