// Pesan galat adalah teks bebas yang dapat memuat nama, nomor induk, sandi, atau catatan, termasuk di dalam
// bentuk pesan mesin (nama properti, ekspresi, argumen `Failed to execute`). Karena itu pesan asli tidak
// pernah dikirim, utuh maupun sebagian: pesan hanya dipakai untuk memilih satu kerangka tetap di bawah, dan
// setiap bagian yang berubah-ubah sudah ditulis sebagai penanda ([nama], [ekspresi], [metode], …).

export const PESAN_DISARING = '[pesan disaring]';

// Nomor galat produksi React yang boleh disebut. Nomor lain menjadi `#[nomor]`.
const GALAT_REACT = [
  31, 62, 130, 137, 152, 185, 200, 284, 299, 300, 301, 306, 310, 321, 418, 419, 421, 422, 423, 425, 426, 482,
];

const KOSONG = ['undefined', 'null'];

// [pola pengenal, kerangka tetap]. Urutan penting: yang khusus lebih dulu daripada "… is undefined".
const KERANGKA = [
  ...GALAT_REACT.map((n) => [new RegExp(`^Minified React error #${n}(?!\\d)`), `Minified React error #${n}`]),
  [/^Minified React error #/, 'Minified React error #[nomor]'],
  [/^Failed to fetch dynamically imported module\b/i, 'Failed to fetch dynamically imported module'],
  [/^error loading dynamically imported module\b/i, 'error loading dynamically imported module'],
  [/^Unable to preload CSS\b/, 'Unable to preload CSS'],
  [/^Loading (?:CSS )?chunk \S+ failed\b/, 'Loading chunk failed'],
  [/is not valid JSON$|^Unexpected (?:token|end of JSON|non-whitespace)|^JSON(?:\.parse| Parse error)/, 'JSON tidak sah'],
  [/^Objects are not valid as a React child\b/, 'Objects are not valid as a React child'],
  [/^Maximum update depth exceeded\b/, 'Maximum update depth exceeded'],
  [/^Too many re-renders\b/, 'Too many re-renders'],
  [/^Invalid hook call\b/, 'Invalid hook call'],
  [/^Rendered more hooks than during the previous render\b/, 'Rendered more hooks than during the previous render.'],
  [/^Rendered fewer hooks than\b/, 'Rendered fewer hooks than expected.'],
  [/^Failed to execute '/, "Failed to execute '[metode]' on '[antarmuka]'"],
  ...KOSONG.flatMap((k) => [
    [new RegExp(`^Cannot read propert(?:y|ies) (?:'.*' )?of ${k}\\b`), `Cannot read properties of ${k} (reading '[nama]')`],
    [new RegExp(`^Cannot set propert(?:y|ies) (?:'.*' )?of ${k}\\b`), `Cannot set properties of ${k} (setting '[nama]')`],
    [new RegExp(`^${k} is not an object \\(evaluating '`), `${k} is not an object (evaluating '[ekspresi]')`],
    [new RegExp(`^can't access property .+ is ${k}$`), `can't access property "[nama]", [ekspresi] is ${k}`],
    [
      new RegExp(`^Cannot destructure property .+ as it is ${k}\\.$`),
      `Cannot destructure property '[nama]' of '[ekspresi]' as it is ${k}.`,
    ],
  ]),
  [/^Cannot access .+ before initialization$/, "Cannot access '[nama]' before initialization"],
  [/ is not a function$/, '[ekspresi] is not a function'],
  [/ is not a function or its return value is not (?:async )?iterable$/, '[ekspresi] is not iterable'],
  [/ is not defined$/, '[nama] is not defined'],
  [/ is not iterable(?: \(cannot read property Symbol\(Symbol\.\w+\)\))?$/, '[ekspresi] is not iterable'],
  [/ is not a constructor$/, '[ekspresi] is not a constructor'],
  [/ is not an object$/, '[ekspresi] is not an object'],
  ...KOSONG.map((k) => [new RegExp(`^\\S+ is ${k}$`), `[ekspresi] is ${k}`]),
  [/^Request failed with status code \d{3}$/, 'Request failed with status code [status]'],
  [/^(?:Failed to construct 'URL': )?Invalid URL\b/, 'Invalid URL'],
  // Pesan tanpa bagian yang berubah: cocok utuh, dikirim sebagai teks tetap yang sama.
  ...[
    'Cannot convert undefined or null to object', 'Assignment to constant variable.', 'Maximum call stack size exceeded',
    'Invalid time value', 'Invalid array length', 'Failed to fetch', 'Network Error', 'Load failed',
    'Importing a module script failed.', 'Penolakan tanpa objek galat',
  ].map((tetap) => [new RegExp(`^${tetap.replaceAll('.', '\\.')}$`), tetap]),
];

/** Selalu salah satu kerangka tetap atau `PESAN_DISARING`; tidak satu huruf pun disalin dari masukan. */
export function pesanKerangka(pesan) {
  if (typeof pesan !== 'string') return PESAN_DISARING;
  return KERANGKA.find(([pola]) => pola.test(pesan))?.[1] ?? PESAN_DISARING;
}
