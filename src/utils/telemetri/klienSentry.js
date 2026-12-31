// Modul utama SDK Sentry; dimuat lewat impor dinamis hanya bila DSN terisi. Satu-satunya modul lain yang mengimpor
// SDK adalah `pelacakan.js` (kinerja), yang dimuat hanya bila laju pelacakan > 0.
// Semua integrasi bawaan mati (replay, profiling, breadcrumb console/DOM/fetch/XHR, sesi, penangkap global).
// Penangkapan galat dilakukan aplikasi sendiri (`telemetri.js`).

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
// Butir selain event galat hanya lewat `susunRentang` (ada bila pelacakan kinerja menyala), yang menyusun amplop rentang
// baru dari daftar izin atau mengembalikan `null`. Transaksi, sesi, laporan klien, lampiran, log, dan lainnya berhenti di sini.
export const hanyaGalat = (buatTransport, susunanDari = () => undefined, susunRentang = () => null) => (opsi) => {
  const asli = buatTransport(opsi);
  return {
    send: ([, butir]) => {
      const galat = butir.flatMap(([kepalaButir, isi]) => {
        const susunan = kepalaButir.type === 'event' ? susunanDari(isi) : undefined;
        return susunan
          ? [[{ type: 'event' }, { ...susunan, sdk: { ...SDK, settings: PENGATURAN_SDK } }]]
          : [];
      });
      if (galat.length === 0) {
        const rentang = susunRentang(butir);
        return rentang ? asli.send(rentang) : Promise.resolve({});
      }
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
  konfigurasi, izin, transport = makeFetchTransport, penyaring = PENYARING, pelacakan, ruteSekarang,
}) {
  const daftarIzin = { ...izin, kode: KODE_GALAT_DIKENAL, rilis: konfigurasi.rilis, lingkungan: konfigurasi.lingkungan };
  // Event hasil penyusun beserta salinannya saat disusun. Hanya penghuni daftar ini yang diteruskan transport.
  const susunan = new WeakMap();
  const lacak = pelacakan && konfigurasi.lajuLacak > 0
    ? pelacakan.siapkanPelacakan({ konfigurasi, izin: daftarIzin, sdk: SDK, rute: ruteSekarang })
    : undefined;
  init({
    dsn: konfigurasi.dsn,
    environment: konfigurasi.lingkungan,
    release: konfigurasi.rilis,
    defaultIntegrations: false,
    integrations: [dedupeIntegration(), ...(lacak ? [lacak.integrasi] : [])],
    // Tanpa pelacakan kedua opsi ini tidak disebut sama sekali: `tracesSampleRate: 0` pun sudah menyalakan jalur rentang SDK.
    ...(lacak && { tracesSampleRate: konfigurasi.lajuLacak, traceLifecycle: 'stream' }),
    sendDefaultPii: false,
    dataCollection: TANPA_DATA,
    sendClientReports: false,
    // Kosong: `sentry-trace` dan `baggage` tidak pernah ditempelkan.
    tracePropagationTargets: [],
    propagateTraceparent: false,
    enhanceFetchErrorMessages: false,
    maxBreadcrumbs: 20,
    transport: hanyaGalat(transport, (event) => susunan.get(event), lacak?.susunRentang),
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
