// Penyaring telemetri: event dan breadcrumb DISUSUN ULANG dari daftar izin, bukan dibersihkan dari yang
// diketahui berbahaya. Medan yang tidak disebut di sini tidak pernah terkirim.
//
// Aturan penyusun: teks yang keluar selalu teks tetap tulisan kami atau anggota daftar tertutup. Teks dari
// saat berjalan hanya dipakai untuk MEMILIH, tidak disalin. Angka dan id dibatasi rentangnya.
// Daftar tertutup yang baru diketahui saat aplikasi berjalan dioper lewat `izin`:
// `{ rute: Set, berkas: Map<url, app:///…>, kode: Set, rilis: string, lingkungan: string }`. Tanpa isinya, medan itu dibuang.
// Aturan data: vault "2026-11-27 Aturan Telemetri Sentry Tiga Repo".

import { pesanKerangka } from './kerangkaPesan.js';
import { KOSAKATA_API } from './kosakataApi.js';
import { DAFTAR_LINGKUNGAN } from './konfigurasi.js';

export const KODE_TIDAK_DIKENAL = 'KODE_TIDAK_DIKENAL';

const JENIS_DIKENAL = new Set([
  'Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError', 'AggregateError',
  'DOMException', 'AbortError', 'NotFoundError', 'NotAllowedError', 'NotSupportedError', 'NotReadableError',
  'QuotaExceededError', 'SecurityError', 'InvalidStateError', 'DataCloneError', 'OperationError', 'ChunkLoadError',
  'AxiosError', 'CanceledError', 'InvalidTokenError', 'UnhandledRejection', 'GalatApi',
]);

const MEKANISME = new Set(['generic', 'react_error_boundary', 'onerror', 'onunhandledrejection', 'axios']);
const METODE = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const PERAN = new Set([
  'super admin', 'admin sekolah', 'pegawai', 'guru mandiri', 'admin mitra industri', 'admin kantin', 'siswa', 'wali siswa',
]);
const TINGKAT = new Set(['fatal', 'error', 'warning', 'info', 'debug']);
const SEGMEN_MAKS = 12;

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// UUID versi 4 tanpa tanda hubung, bentuk yang dibuat SDK.
const POLA_ID_EVENT = /^[0-9a-f]{12}4[0-9a-f]{3}[89ab][0-9a-f]{15}$/;
const POLA_RILIS = /^abseninaja-web@\d{1,4}\.\d{1,4}\.\d{1,4}\+(?:[0-9a-f]{7,12}|lokal)$/i;

// Waktu (detik sejak 1970) hanya diterima bila dekat dengan jam perangkat. Rentang tetap yang lebar masih
// memuat angka 10 digit, misalnya nomor induk.
const SELISIH_WAKTU_MAKS = 24 * 60 * 60;
export const angkaWaktu = (nilai) => (
  Number.isFinite(nilai) && Math.abs(nilai - Date.now() / 1000) <= SELISIH_WAKTU_MAKS ? nilai : undefined
);
const bulatDalam = (nilai, min, maks) => (Number.isInteger(nilai) && nilai >= min && nilai <= maks ? nilai : undefined);
export const statusHttp = (nilai) => bulatDalam(nilai, 100, 599);
const pilih = (nilai, daftar) => (daftar?.has(nilai) ? nilai : undefined);
export const metodeHttp = (nilai) => (typeof nilai === 'string' ? pilih(nilai.toUpperCase(), METODE) : undefined);

// Membuang medan kosong; objek tanpa medan menjadi `undefined`.
const rapikan = (objek) => {
  const isi = Object.entries(objek).filter(([, nilai]) => nilai !== undefined);
  return isi.length > 0 ? Object.fromEntries(isi) : undefined;
};

/** Pola jalur API dari URL permintaan; alamat di luar API aplikasi menjadi `[luar]`. */
export function saringJalurApi(alamat) {
  if (typeof alamat !== 'string') return '[luar]';
  const tanpaQuery = alamat.split(/[?#]/, 1)[0];
  const jalur = tanpaQuery.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '');
  if (!/^\/api\//.test(jalur)) return '[luar]';
  const segmen = jalur.split('/').filter(Boolean).slice(0, SEGMEN_MAKS);
  return `/${segmen.map((bagian, i) => {
    if (segmen[i - 1] === 'aktivasi') return ':token';
    return KOSAKATA_API.has(bagian) ? bagian : ':id';
  }).join('/')}`;
}

// Angka lebih dari 9 digit (NISN, NIK, telepon) tidak pernah dianggap id, baik bertipe angka maupun teks.
const idAman = (nilai) => {
  if (typeof nilai === 'number') return bulatDalam(nilai, 1, 999_999_999);
  if (typeof nilai !== 'string') return undefined;
  return POLA_UUID.test(nilai) || /^[1-9]\d{0,8}$/.test(nilai) ? nilai : undefined;
};

export function saringPengguna(pengguna) {
  const id = idAman(pengguna?.id);
  if (id === undefined) return undefined;
  return rapikan({ id, peran: pilih(pengguna.peran, PERAN), sekolah_id: idAman(pengguna.sekolah_id) });
}

export function saringBreadcrumb(jejak, izin) {
  const waktu = angkaWaktu(jejak?.timestamp);
  if (jejak?.category === 'navigation') {
    const to = pilih(jejak.data?.to, izin?.rute);
    return to ? rapikan({ category: 'navigation', timestamp: waktu, data: { to } }) : null;
  }
  if (jejak?.category === 'api') {
    const method = metodeHttp(jejak.data?.method);
    if (!method) return null;
    return rapikan({
      category: 'api',
      timestamp: waktu,
      data: rapikan({ method, path: saringJalurApi(jejak.data.path), status_code: statusHttp(jejak.data.status_code) }),
    });
  }
  return null;
}

// Hanya berkas bundel aplikasi sendiri, yaitu alamat yang tercatat saat build; hasilnya nilai dari daftar itu.
// Bentuk yang sama dipakai pada `debug_meta.code_file`, agar source map tetap cocok di Sentry.
export function saringBerkasTumpukan(nama, berkas) {
  if (typeof nama !== 'string') return undefined;
  return berkas?.get(nama.split(/[?#]/, 1)[0]);
}

// Tanpa berkas aplikasi, bingkai dibuang seluruhnya. `function` tidak pernah dikirim: nama metode dapat berasal
// dari data (`{ [nama]() {} }`), sedangkan Sentry memulihkan nama fungsi dari source map.
const saringBingkai = (bingkai, berkas) => {
  const filename = saringBerkasTumpukan(bingkai?.filename, berkas);
  if (!filename) return null;
  return rapikan({
    filename,
    lineno: bulatDalam(bingkai.lineno, 1, 999_999),
    colno: bulatDalam(bingkai.colno, 0, 9_999_999),
    in_app: typeof bingkai.in_app === 'boolean' ? bingkai.in_app : undefined,
  });
};

const saringMekanisme = (mekanisme) => {
  const type = pilih(mekanisme?.type, MEKANISME);
  if (!type) return undefined;
  return rapikan({ type, handled: typeof mekanisme.handled === 'boolean' ? mekanisme.handled : undefined });
};

const saringPengecualian = (nilai, pesanTetap, berkas) => {
  const frames = (nilai?.stacktrace?.frames ?? []).slice(-50).map((satu) => saringBingkai(satu, berkas)).filter(Boolean);
  return rapikan({
    type: pilih(nilai?.type, JENIS_DIKENAL) ?? 'Error',
    value: pesanTetap ?? pesanKerangka(nilai?.value),
    mechanism: saringMekanisme(nilai?.mechanism),
    stacktrace: frames.length > 0 ? { frames } : undefined,
  });
};

const saringGambarDebug = (gambar, berkas) => {
  const codeFile = saringBerkasTumpukan(gambar?.code_file, berkas);
  const debugId = typeof gambar?.debug_id === 'string' && POLA_UUID.test(gambar.debug_id) ? gambar.debug_id : undefined;
  return gambar?.type === 'sourcemap' && codeFile && debugId
    ? { type: 'sourcemap', code_file: codeFile, debug_id: debugId }
    : null;
};

const saringApi = (api, izin) => {
  const metode = metodeHttp(api?.metode);
  const status = statusHttp(api?.status);
  if (!metode || status === undefined) return null;
  const kode = typeof api.kode === 'string' && api.kode !== ''
    ? pilih(api.kode, izin?.kode) ?? KODE_TIDAK_DIKENAL
    : undefined;
  return { metode, jalur: saringJalurApi(api.jalur), status, kode };
};

/**
 * Event keluar disusun dari: potongan event SDK yang diizinkan, ditambah `petunjuk` dari aplikasi
 * (`konteks.pengguna`, `konteks.rute`, `api`). `tags`, `user`, `extra`, `contexts`, `request`, `transaction`,
 * `fingerprint`, dan `release` milik SDK tidak pernah dibaca.
 */
export function saringEvent(event, petunjuk, izin) {
  const rute = pilih(petunjuk?.konteks?.rute, izin?.rute);
  const api = saringApi(petunjuk?.api, izin);
  const values = (event.exception?.values ?? []).slice(-5).map((nilai) => saringPengecualian(
    nilai,
    api ? `${api.metode} ${api.jalur} menjawab ${api.status}` : undefined,
    izin?.berkas,
  ));
  const images = (event.debug_meta?.images ?? []).map((gambar) => saringGambarDebug(gambar, izin?.berkas)).filter(Boolean);
  const breadcrumbs = (event.breadcrumbs ?? []).map((jejak) => saringBreadcrumb(jejak, izin)).filter(Boolean);

  return rapikan({
    event_id: typeof event.event_id === 'string' && POLA_ID_EVENT.test(event.event_id) ? event.event_id : undefined,
    timestamp: angkaWaktu(event.timestamp),
    platform: 'javascript',
    level: pilih(event.level, TINGKAT) ?? 'error',
    // Dari konfigurasi build (`izin.lingkungan`), bukan dari event: event.environment dapat diisi pemanggil mana pun.
    environment: DAFTAR_LINGKUNGAN.includes(izin?.lingkungan) ? izin.lingkungan : undefined,
    release: POLA_RILIS.test(izin?.rilis ?? '') ? izin.rilis : undefined,
    transaction: rute,
    tags: rapikan({
      rute,
      metode: api?.metode,
      jalur: api?.jalur,
      status_http: api?.status,
      kode_galat: api?.kode,
    }),
    fingerprint: api ? ['galat-api', api.metode, api.jalur, String(api.status)] : undefined,
    user: saringPengguna(petunjuk?.konteks?.pengguna),
    exception: values.length > 0 ? { values } : undefined,
    debug_meta: images.length > 0 ? { images } : undefined,
    breadcrumbs: breadcrumbs.length > 0 ? breadcrumbs : undefined,
  });
}
