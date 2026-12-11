// Satu-satunya modul yang mengimpor SDK Sentry; dimuat lewat impor dinamis hanya bila DSN terisi.
// Galat saja: semua integrasi bawaan mati (tracing, replay, profiling, breadcrumb console/DOM/fetch/XHR, sesi,
// penangkap global). Penangkapan dilakukan aplikasi sendiri (`telemetri.js`).

import {
  addBreadcrumb, captureException, dedupeIntegration, getCurrentScope, getGlobalScope, getIsolationScope, init,
  makeFetchTransport, SDK_VERSION,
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

// Identitas SDK pada muatan keluar. `infer_ip: never` melarang server Sentry menyimpulkan alamat IP pengirim.
const SDK = Object.freeze({ name: 'sentry.javascript.react', version: SDK_VERSION });
const PENGATURAN_SDK = Object.freeze({ infer_ip: 'never' });

// Lapis kedua sesudah penyaring. Yang boleh keluar hanya event yang dikenali `susunanDari` sebagai hasil penyusun,
// dan yang dikirim adalah salinan susunan itu, bukan objek yang sudah sempat disentuh SDK. Jalur yang tidak memanggil
// `beforeSend` (galat internal SDK, amplop yang dikirim langsung) karenanya berhenti di sini. Kepala amplop dan kepala
// butir ditulis ulang, sehingga konteks tracing, DSN, atau kunci lain tidak ikut.
export const hanyaGalat = (buatTransport, susunanDari = () => undefined) => (opsi) => {
  const asli = buatTransport(opsi);
  return {
    send: ([, butir]) => {
      const galat = butir.flatMap(([kepalaButir, isi]) => {
        const susunan = kepalaButir.type === 'event' ? susunanDari(isi) : undefined;
        return susunan
          ? [[{ type: 'event' }, { ...susunan, sdk: { ...SDK, settings: PENGATURAN_SDK } }]]
          : [];
      });
      if (galat.length === 0) return Promise.resolve({});
      const [[, { event_id }]] = galat;
      return asli.send([{ event_id, sent_at: new Date().toISOString(), sdk: SDK }, galat]);
    },
    flush: (batas) => asli.flush(batas),
  };
};

const TRANSPORT_FETCH = Object.freeze({
  fetchOptions: Object.freeze({ referrerPolicy: 'no-referrer', credentials: 'omit' }),
});

const PENYARING = Object.freeze({ saringEvent, saringBreadcrumb });

export function pasangKlien({
  konfigurasi, izin, transport = makeFetchTransport, penyaring = PENYARING,
}) {
  const daftarIzin = { ...izin, kode: KODE_GALAT_DIKENAL, rilis: konfigurasi.rilis, lingkungan: konfigurasi.lingkungan };
  // Event hasil penyusun beserta salinannya saat disusun. Hanya penghuni daftar ini yang diteruskan transport.
  const susunan = new WeakMap();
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
    transport: hanyaGalat(transport, (event) => susunan.get(event)),
    // Pengiriman ke Sentry tidak membawa asal situs (`Referer`) dan tidak membawa cookie atau kredensial lain.
    transportOptions: TRANSPORT_FETCH,
    // Penyaring yang melempar berarti event atau jejak dibuang, tidak pernah terkirim mentah.
    beforeSend: (event, petunjuk) => {
      try {
        if (petunjuk) petunjuk.attachments = [];
        const hasil = penyaring.saringEvent(event, petunjuk?.data, daftarIzin);
        if (hasil) susunan.set(hasil, JSON.parse(JSON.stringify(hasil)));
        return hasil;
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
    kosongkanJejak: () => {
      for (const lingkup of [getCurrentScope(), getIsolationScope(), getGlobalScope()]) lingkup.clearBreadcrumbs();
    },
  };
}
