// Penyaring rentang kinerja. Sama dengan `saring.js`: rentang keluar DISUSUN ULANG dari daftar izin. Nama rentang,
// atribut, dan kepala amplop buatan SDK tidak pernah disalin; teks yang keluar selalu teks tetap tulisan kami atau
// anggota daftar tertutup. Jenis rentang (`sentry.op`) yang tidak disebut di sini dibuang seluruhnya.

import { DAFTAR_LINGKUNGAN } from './konfigurasi.js';
import { RUTE_TIDAK_DIKENAL } from './polaRute.js';
import { angkaWaktu, metodeHttp, saringJalurApi, statusHttp } from './saring.js';

export const JENIS_ISI_RENTANG = 'application/vnd.sentry.items.span.v2+json';

const RENTANG_HALAMAN = new Set(['pageload', 'navigation', 'navigation.redirect']);
const RENTANG_API = 'http.client';

const inp = (nama) => ({ nama, atribut: 'browser.web_vital.inp.value', maks: 60_000 });
// Web vitals: nama tetap, atribut nilai, dan batas atas yang masuk akal (milidetik; CLS tanpa satuan).
const RENTANG_VITAL = new Map([
  ['ui.webvital.lcp', { nama: 'Largest contentful paint', atribut: 'browser.web_vital.lcp.value', maks: 600_000 }],
  ['ui.webvital.cls', { nama: 'Layout shift', atribut: 'browser.web_vital.cls.value', maks: 100 }],
  ['ui.interaction.click', inp('Click')],
  ['ui.interaction.press', inp('Key press')],
  ['ui.interaction.drag', inp('Drag')],
  ['ui.interaction.hover', inp('Hover')],
]);

const ASAL = new Set([
  'auto.pageload.browser', 'auto.navigation.browser', 'auto.http.browser',
  'auto.ui.browser.lcp', 'auto.ui.browser.cls', 'auto.ui.browser.inp',
]);
const LAMA_MAKS = 60 * 60 * 1000;

const POLA_JEJAK = /^[0-9a-f]{32}$/;
const POLA_RENTANG = /^[0-9a-f]{16}$/;
const POLA_RILIS = /^abseninaja-web@\d{1,4}\.\d{1,4}\.\d{1,4}\+(?:[0-9a-f]{7,12}|lokal)$/i;

const cocok = (nilai, pola) => (typeof nilai === 'string' && pola.test(nilai) ? nilai : undefined);
const angka = (nilai, maks) => (Number.isFinite(nilai) && nilai >= 0 && nilai <= maks ? nilai : undefined);

const bertipe = (nilai) => {
  if (typeof nilai === 'string') return { type: 'string', value: nilai };
  return { type: Number.isInteger(nilai) ? 'integer' : 'double', value: nilai };
};

/**
 * Satu rentang berbentuk v2 menjadi rentang baru, atau `null` bila jenisnya tidak dikenal atau medan wajibnya tidak sah.
 * `konteks`: `{ izin, sdk, laju, ruteSaat(detik) }`.
 */
export function saringRentang(rentang, { izin, sdk, laju, ruteSaat }) {
  const lama = (kunci) => rentang?.attributes?.[kunci]?.value;
  const op = lama('sentry.op');
  const halaman = RENTANG_HALAMAN.has(op);
  const vital = RENTANG_VITAL.get(op);
  if (!halaman && !vital && op !== RENTANG_API) return null;

  const traceId = cocok(rentang.trace_id, POLA_JEJAK);
  const spanId = cocok(rentang.span_id, POLA_RENTANG);
  const mulai = angkaWaktu(rentang.start_timestamp);
  const selesai = angkaWaktu(rentang.end_timestamp);
  if (!traceId || !spanId || mulai === undefined || selesai === undefined || selesai < mulai) return null;

  const rute = (nilai) => (izin?.rute?.has(nilai) ? nilai : undefined);
  const segmen = rentang.is_segment === true;
  const atribut = {};
  const isi = (kunci, nilai) => { if (nilai !== undefined) atribut[kunci] = bertipe(nilai); };
  let nama;
  let ruteSegmen;

  if (halaman) {
    nama = rute(rentang.name) ?? RUTE_TIDAK_DIKENAL;
    ruteSegmen = segmen ? nama : rute(lama('sentry.segment.name'));
  } else if (vital) {
    const nilai = angka(lama(vital.atribut), vital.maks);
    if (nilai === undefined) return null;
    nama = vital.nama;
    // SDK menempelkan INP pada muat halaman pertama; yang lebih berguna adalah halaman yang aktif saat interaksi.
    // LCP dan CLS memang milik rentang induknya.
    const saatInteraksi = op.startsWith('ui.interaction.') ? rute(ruteSaat?.(mulai)) : undefined;
    ruteSegmen = saatInteraksi ?? rute(lama('sentry.segment.name')) ?? rute(ruteSaat?.(mulai));
    isi(vital.atribut, nilai);
    isi('sentry.pageload.span_id', cocok(lama('sentry.pageload.span_id'), POLA_RENTANG));
  } else {
    const metode = metodeHttp(lama('http.request.method'));
    const jalur = saringJalurApi(lama('url.full'));
    if (!metode || jalur === '[luar]') return null;
    nama = `${metode} ${jalur}`;
    ruteSegmen = segmen ? undefined : rute(lama('sentry.segment.name'));
    isi('http.request.method', metode);
    isi('http.response.status_code', statusHttp(lama('http.response.status_code')));
    if (segmen) isi('sentry.segment.name', nama);
  }

  isi('sentry.op', op);
  isi('sentry.origin', ASAL.has(lama('sentry.origin')) ? lama('sentry.origin') : undefined);
  if (ruteSegmen) {
    isi('sentry.segment.name', ruteSegmen);
    isi('sentry.segment.name.source', 'route');
  }
  isi('sentry.segment.id', cocok(lama('sentry.segment.id'), POLA_RENTANG));
  isi('sentry.exclusive_time', angka(lama('sentry.exclusive_time'), LAMA_MAKS));
  isi('sentry.sample_rate', angka(laju, 1));
  isi('sentry.trace_lifecycle', 'stream');
  isi('sentry.sdk.name', sdk?.name);
  isi('sentry.sdk.version', sdk?.version);
  isi('sentry.release', cocok(izin?.rilis, POLA_RILIS));
  isi('sentry.environment', DAFTAR_LINGKUNGAN.includes(izin?.lingkungan) ? izin.lingkungan : undefined);

  const induk = cocok(rentang.parent_span_id, POLA_RENTANG);
  return {
    trace_id: traceId,
    span_id: spanId,
    ...(induk && { parent_span_id: induk }),
    name: nama,
    start_timestamp: mulai,
    end_timestamp: selesai,
    status: rentang.status === 'error' ? 'error' : 'ok',
    is_segment: segmen,
    attributes: atribut,
  };
}

/** Amplop rentang baru dari butir amplop SDK, atau `null` bila tidak ada satu pun rentang yang boleh keluar. */
export function susunAmplopRentang(butir, konteks) {
  const semua = butir
    .filter(([kepala]) => kepala.type === 'span' && kepala.content_type === JENIS_ISI_RENTANG)
    .flatMap(([, muatan]) => muatan?.items ?? [])
    .map((rentang) => saringRentang(rentang, konteks))
    .filter(Boolean);
  if (semua.length === 0) return null;

  const traceId = semua[0].trace_id;
  const rentang = semua.filter((satu) => satu.trace_id === traceId);
  const { izin, sdk, laju, kunciPublik } = konteks;
  // Kepala `trace` disusun sendiri: Sentry memerlukannya untuk menerima rentang, tetapi salinan SDK memuat nama transaksi.
  const jejak = {
    trace_id: traceId,
    public_key: kunciPublik,
    sample_rate: String(laju),
    sampled: 'true',
    release: cocok(izin?.rilis, POLA_RILIS),
    environment: DAFTAR_LINGKUNGAN.includes(izin?.lingkungan) ? izin.lingkungan : undefined,
  };
  return [
    { sent_at: new Date().toISOString(), sdk, trace: jejak },
    [[
      { type: 'span', item_count: rentang.length, content_type: JENIS_ISI_RENTANG },
      // `never`: server Sentry dilarang menyimpulkan alamat IP dan user agent pengirim.
      { version: 2, ingest_settings: { infer_ip: 'never', infer_user_agent: 'never' }, items: rentang },
    ]],
  ];
}
