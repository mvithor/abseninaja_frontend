// Penyaring telemetri: event dan breadcrumb DISUSUN ULANG dari daftar izin, bukan dibersihkan dari yang
// diketahui berbahaya. Medan yang tidak disebut di sini tidak pernah terkirim. Daftar yang baru diketahui saat
// aplikasi berjalan (berkas bundel) dioper lewat `izin`.
// Aturan: vault "2026-11-27 Aturan Telemetri Sentry Tiga Repo".

import { KOSAKATA_API } from './kosakataApi.js';
import { DAFTAR_LINGKUNGAN } from './konfigurasi.js';

export const PESAN_DISARING = '[pesan disaring]';

const PANJANG_MAKS = 300;

// Urutan penting: URL dan jalur dulu (isinya dapat memuat pola lain), lalu token, email, dan angka.
const POLA_RAHASIA = [
  [/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, '[url]'],
  [/\b(?:data|blob|mailto|tel):\S+/gi, '[url]'],
  [/(?:\/[^\s/?#"'()]*)+\?[^\s"'()]*/g, '[url]'],
  [/\/aktivasi\/[^\s"'()]+/gi, '/aktivasi/:token'],
  [/\?[^\s=&"']+=[^\s"']*/g, '?[query]'],
  [/\b(?:bearer|basic)\s+\S+/gi, '[token]'],
  [/\beyJ[\w-]+(?:\.[\w-]+){1,4}/g, '[token]'],
  [/[^\s@"'<>(),;:]+@[^\s@"'<>(),;:]+/g, '[email]'],
  [/(?:\+|\b)\d(?:[\s().-]?\d){6,}/g, '[angka]'],
  [/\b(?=[\w-]*\d)(?=[\w-]*[a-z])[\w-]{20,}/gi, '[token]'],
];

export function saringTeks(nilai) {
  if (typeof nilai !== 'string') return '';
  return POLA_RAHASIA
    .reduce((teks, [pola, ganti]) => teks.replace(pola, ganti), nilai.slice(0, 2000))
    .slice(0, PANJANG_MAKS);
}

// Pesan galat adalah teks bebas: nama, sandi, dan catatan tidak dapat dikenali dengan pola. Karena itu hanya
// bentuk pesan dari mesin JavaScript dan pustaka yang dikenal yang dikirim; sisanya diganti PESAN_DISARING.
// Slot nama kode harus diawali huruf kecil (atau sangat pendek, hasil pemendekan bundel), sehingga nama orang
// yang kebetulan dipakai sebagai kunci objek tidak lolos.
const NAMA = String.raw`(?:[a-z_$][\w$]{0,40}|[A-Za-z_$][\w$]?|Symbol\(Symbol\.\w+\))`;
const RANTAI = String.raw`${NAMA}(?:(?:\.|\?\.)[A-Za-z_$][\w$]{0,40}|\[\d{1,4}\]|\(\.\.\.\))*`;

const POLA_PESAN_UTUH = [
  String.raw`Cannot (?:read|set) propert(?:y|ies) of (?:undefined|null)(?: \((?:reading|setting) '${NAMA}'\))?`,
  String.raw`${RANTAI} is not (?:a function|defined|iterable|a constructor|an object)`,
  String.raw`Cannot access '${NAMA}' before initialization`,
  String.raw`(?:undefined|null) is not an object \(evaluating '${RANTAI}'\)`,
  String.raw`Cannot convert undefined or null to object`,
  String.raw`Cannot destructure property '${NAMA}' of '${RANTAI}' as it is (?:undefined|null)\.`,
  String.raw`Assignment to constant variable\.`,
  String.raw`Maximum call stack size exceeded`,
  String.raw`Invalid (?:time value|array length|URL|hook call)`,
  String.raw`Rendered (?:more|fewer) hooks than during the previous render\.`,
  String.raw`Request failed with status code \d{3}`,
  String.raw`Failed to fetch`,
  String.raw`Network Error`,
  String.raw`Load failed`,
  String.raw`Importing a module script failed\.`,
  String.raw`Penolakan tanpa objek galat`,
].map((pola) => new RegExp(`^(?:${pola})$`));

// [pola awal pesan, pengganti tetap]: ekor pesan ini dapat memuat data, jadi selalu dibuang.
const POLA_PESAN_AWALAN = [
  [/^Minified React error #(\d{1,4})\b/, (c) => `Minified React error #${c[1]}`],
  [/^Failed to fetch dynamically imported module\b/i, () => 'Failed to fetch dynamically imported module'],
  [/^error loading dynamically imported module\b/i, () => 'error loading dynamically imported module'],
  [/^Unable to preload CSS\b/, () => 'Unable to preload CSS'],
  [/^Loading (?:CSS )?chunk \S+ failed\b/, () => 'Loading chunk failed'],
  [/is not valid JSON$|^Unexpected (?:token|end of JSON|non-whitespace)|^JSON(?:\.parse| Parse error)/, () => 'JSON tidak sah'],
  [/^Objects are not valid as a React child\b/, () => 'Objects are not valid as a React child'],
  [/^Maximum update depth exceeded\b/, () => 'Maximum update depth exceeded'],
  [/^Too many re-renders\b/, () => 'Too many re-renders'],
  [/^Failed to execute '(\w{1,40})' on '(\w{1,40})'/, (c) => `Failed to execute '${c[1]}' on '${c[2]}'`],
];

export function saringPesan(pesan) {
  if (typeof pesan !== 'string') return PESAN_DISARING;
  for (const [pola, ganti] of POLA_PESAN_AWALAN) {
    const cocok = pola.exec(pesan);
    if (cocok) return ganti(cocok);
  }
  if (!POLA_PESAN_UTUH.some((pola) => pola.test(pesan))) return PESAN_DISARING;
  return saringTeks(pesan);
}

const JENIS_DIKENAL = new Set([
  'Error', 'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'URIError', 'EvalError', 'AggregateError',
  'DOMException', 'AbortError', 'NotFoundError', 'NotAllowedError', 'NotSupportedError', 'NotReadableError',
  'QuotaExceededError', 'SecurityError', 'InvalidStateError', 'DataCloneError', 'OperationError', 'ChunkLoadError',
  'AxiosError', 'CanceledError', 'InvalidTokenError', 'UnhandledRejection', 'GalatApi',
]);

const METODE = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const PERAN = new Set([
  'super admin', 'admin sekolah', 'pegawai', 'guru mandiri', 'admin mitra industri', 'admin kantin', 'siswa', 'wali siswa',
]);
const TINGKAT = new Set(['fatal', 'error', 'warning', 'info', 'debug']);

const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const POLA_ID_EVENT = /^[0-9a-f]{32}$/i;
const POLA_RILIS = /^abseninaja-web@[\w.-]{1,40}\+[\w]{1,40}$/;
const POLA_KODE = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+){0,12}$/;
// Pola rute: kata tetap tanpa angka (kecuali "404") atau parameter `:nama`.
const POLA_RUTE = /^(?:\/|(?:\/(?::[A-Za-z_]+|[A-Za-z]+(?:[-_][A-Za-z]+)*|404|\*))+\/?)$/;
const POLA_MEKANISME = /^[a-z][\w.]{0,60}$/i;

const bulatAman = (nilai) => (Number.isInteger(nilai) && nilai >= 0 ? nilai : undefined);
const bulatDalam = (nilai, min, maks) => (Number.isInteger(nilai) && nilai >= min && nilai <= maks ? nilai : undefined);
const angkaWaktu = (nilai) => (Number.isFinite(nilai) ? nilai : undefined);
const cocok = (nilai, pola) => (typeof nilai === 'string' && pola.test(nilai) ? nilai : undefined);
const pilih = (nilai, daftar) => (daftar.has(nilai) ? nilai : undefined);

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
  const segmen = jalur.split('/').filter(Boolean);
  return `/${segmen.map((bagian, i) => {
    if (segmen[i - 1] === 'aktivasi') return ':token';
    return KOSAKATA_API.has(bagian) ? bagian : ':id';
  }).join('/')}`;
}

// Angka lebih dari 9 digit (NISN, NIK, telepon) tidak pernah dianggap id, baik bertipe angka maupun teks.
const idAman = (nilai) => {
  if (typeof nilai === 'number') return Number.isInteger(nilai) && nilai > 0 && nilai < 1e9 ? nilai : undefined;
  if (typeof nilai !== 'string') return undefined;
  return POLA_UUID.test(nilai) || /^[1-9]\d{0,8}$/.test(nilai) ? nilai : undefined;
};

export function saringPengguna(pengguna) {
  const id = idAman(pengguna?.id);
  if (id === undefined) return undefined;
  return rapikan({ id, peran: pilih(pengguna.peran, PERAN), sekolah_id: idAman(pengguna.sekolah_id) });
}

export function saringRute(rute) {
  return cocok(rute, POLA_RUTE);
}

export function saringBreadcrumb(jejak) {
  const waktu = angkaWaktu(jejak?.timestamp);
  if (jejak?.category === 'navigation') {
    const to = saringRute(jejak.data?.to);
    return to ? rapikan({ category: 'navigation', timestamp: waktu, data: { to } }) : null;
  }
  if (jejak?.category === 'api') {
    const method = pilih(String(jejak.data?.method ?? '').toUpperCase(), METODE);
    if (!method) return null;
    const status = bulatAman(jejak.data.status_code);
    return rapikan({
      category: 'api',
      timestamp: waktu,
      data: rapikan({ method, path: saringJalurApi(jejak.data.path), status_code: status }),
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
  const type = cocok(mekanisme?.type, POLA_MEKANISME);
  if (!type) return undefined;
  return rapikan({ type, handled: typeof mekanisme.handled === 'boolean' ? mekanisme.handled : undefined });
};

const saringPengecualian = (nilai, pesanTetap, berkas) => {
  const frames = (nilai?.stacktrace?.frames ?? []).slice(-50).map((satu) => saringBingkai(satu, berkas)).filter(Boolean);
  return rapikan({
    type: pilih(nilai?.type, JENIS_DIKENAL) ?? 'Error',
    value: pesanTetap ?? saringPesan(nilai?.value),
    mechanism: saringMekanisme(nilai?.mechanism),
    stacktrace: frames.length > 0 ? { frames } : undefined,
  });
};

const saringGambarDebug = (gambar, berkas) => {
  const codeFile = saringBerkasTumpukan(gambar?.code_file, berkas);
  const debugId = cocok(gambar?.debug_id, POLA_UUID);
  return gambar?.type === 'sourcemap' && codeFile && debugId
    ? { type: 'sourcemap', code_file: codeFile, debug_id: debugId }
    : null;
};

const saringApi = (api) => {
  const metode = pilih(String(api?.metode ?? '').toUpperCase(), METODE);
  const status = bulatAman(api?.status);
  if (!metode || status === undefined) return null;
  return { metode, jalur: saringJalurApi(api.jalur), status, kode: cocok(api.kode, POLA_KODE)?.slice(0, 60) };
};

/**
 * Event keluar disusun dari: potongan event SDK yang diizinkan, ditambah `petunjuk` dari aplikasi
 * (`konteks.pengguna`, `konteks.rute`, `api`). `tags`, `user`, `extra`, `contexts`, dan `request` milik SDK
 * tidak pernah dibaca.
 */
export function saringEvent(event, petunjuk, izin) {
  const rute = saringRute(petunjuk?.konteks?.rute);
  const api = saringApi(petunjuk?.api);
  const values = (event.exception?.values ?? []).slice(-5).map((nilai) => saringPengecualian(
    nilai,
    api ? `${api.metode} ${api.jalur} menjawab ${api.status}` : undefined,
    izin?.berkas,
  ));
  const images = (event.debug_meta?.images ?? []).map((gambar) => saringGambarDebug(gambar, izin?.berkas)).filter(Boolean);
  const breadcrumbs = (event.breadcrumbs ?? []).map(saringBreadcrumb).filter(Boolean);

  return rapikan({
    event_id: cocok(event.event_id, POLA_ID_EVENT),
    timestamp: angkaWaktu(event.timestamp),
    platform: 'javascript',
    level: pilih(event.level, TINGKAT) ?? 'error',
    environment: DAFTAR_LINGKUNGAN.includes(event.environment) ? event.environment : undefined,
    release: cocok(event.release, POLA_RILIS),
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
