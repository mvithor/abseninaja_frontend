// BUNDEL-W: halaman publik (login, verifikasi dokumen, landing, aktivasi) tidak boleh membayar jsPDF, autoTable, pemilih tanggal
// MUI X, date-fns, dan mock dummy lewat entri aplikasi. Penjaga statis tanpa build penuh: menelusuri impor STATIS dari
// src/index.jsx dan dari berkas halaman publik (import() dinamis sengaja tidak diikuti, karena itu batas chunk).
// Pemeriksaan ukuran nyata dilakukan manual dengan `vite build --manifest` (lihat LAPORAN-BUNDEL-W.md).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('..', import.meta.url));

/** Hapus komentar blok dan baris supaya impor yang dikomentari tidak terhitung (string URL "//" tidak dipakai di pernyataan impor). */
const tanpaKomentar = (teks) => teks.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');

/** Penentu modul dari impor/ekspor STATIS (`import x from`, `import 'x'`, `export ... from`). `import('x')` tidak ikut. */
export const impotStatis = (teks) => {
  const hasil = [];
  const pola = /(?:^|[;\n}])\s*(?:import|export)\s+(?:[^'"()]*?\s+from\s+|)['"]([^'"\n]+)['"]/g;
  for (const cocok of tanpaKomentar(teks).matchAll(pola)) hasil.push(cocok[1]);
  return hasil;
};

const EKSTENSI = ['', '.js', '.jsx', '.mjs', '/index.js', '/index.jsx'];

/** Jalur berkas lokal untuk penentu relatif atau berawalan `src/`; null untuk paket npm. */
const selesaikanLokal = (penentu, dari, ada) => {
  let dasar;
  if (penentu.startsWith('.')) dasar = join(dirname(dari), penentu);
  else if (penentu.startsWith('src/')) dasar = join(SRC, penentu.slice(4));
  else return null;
  return EKSTENSI.map((e) => dasar + e).find((c) => ada(c)) ?? null;
};

/**
 * Himpunan berkas lokal dan paket npm yang terjangkau secara statis dari `akar`.
 * `baca` dan `ada` bisa diganti (uji penjaga ini sendiri memakai sistem berkas tiruan).
 */
export const jangkauanStatis = (akar, { baca = (j) => readFileSync(j, 'utf8'), ada = (j) => existsSync(j) && statSync(j).isFile() } = {}) => {
  const berkas = new Set();
  const paket = new Map(); // penentu paket -> berkas pertama yang mengimpornya
  const antre = [...akar];
  while (antre.length) {
    const jalur = antre.pop();
    if (berkas.has(jalur)) continue;
    berkas.add(jalur);
    if (!/\.(jsx?|mjs)$/.test(jalur)) continue;
    for (const penentu of impotStatis(baca(jalur))) {
      const lokal = selesaikanLokal(penentu, jalur, ada);
      if (lokal) antre.push(lokal);
      else if (!penentu.startsWith('.') && !penentu.startsWith('src/') && !paket.has(penentu)) paket.set(penentu, jalur);
    }
  }
  return { berkas, paket };
};

const REL = (j) => relative(SRC, j).split(sep).join('/');
const DILARANG_PAKET = [/^jspdf(-autotable)?$/, /^@mui\/x-date-pickers(\/|$)/, /^date-fns(\/|$)/, /^dayjs(\/|$)/, /^fflate$/, /^html2canvas$/];
// formatPemilih.js dan useTanggalString.js murni (tanpa pustaka pemilih), jadi boleh terjangkau; komponen dan penyedianya tidak.
const DILARANG_LOKAL = [/^mocks\/dummy\//, /^components\/forms\/pemilih\/(Pemilih|Isian|Penyedia)\w*\.jsx$/, /^components\/forms\/pemilih\/localeTeks/, /^utils\/pustakaPdf\.js$/];

const periksa = (akar) => {
  const { berkas, paket } = jangkauanStatis(akar);
  const paketLarang = [...paket].filter(([p]) => DILARANG_PAKET.some((r) => r.test(p))).map(([p, dari]) => `${p} (dari ${REL(dari)})`);
  const lokalLarang = [...berkas].map(REL).filter((j) => DILARANG_LOKAL.some((r) => r.test(j)));
  return { paketLarang, lokalLarang, jumlah: berkas.size };
};

const daftar = (dir, saring = (n) => /\.jsx?$/.test(n) && !/\.test\.js$/.test(n)) =>
  readdirSync(join(SRC, dir)).filter(saring).map((n) => join(SRC, dir, n));

// Akar halaman publik selain entri: setiap halaman lazy di grup BlankLayout dan landing, ditambah tata letaknya.
const AKAR_PUBLIK = [
  'layouts/blank/BlankLayout.jsx',
  'views/authentication/auth/Login.jsx',
  'views/authentication/auth/Activation.jsx',
  'views/authentication/Error.jsx',
  'views/authentication/Forbidden.jsx',
  'views/privacy-policy/PrivacyPolicy.jsx',
  'views/verifikasi-dokumen/VerifikasiDokumen.jsx',
  'views/landing/layout/LandingLayout.jsx',
  ...daftar('views/landing/pages').map(REL),
].map((j) => join(SRC, j));

describe('entri aplikasi (src/index.jsx)', () => {
  it('tidak menjangkau secara statis jsPDF, autoTable, pemilih tanggal, date-fns, atau mock dummy', () => {
    const { paketLarang, lokalLarang, jumlah } = periksa([join(SRC, 'index.jsx')]);
    assert.ok(jumlah > 50, `penelusuran menjangkau banyak berkas (dapat ${jumlah})`);
    assert.deepEqual(paketLarang, []);
    assert.deepEqual(lokalLarang, []);
  });

  it('modul dummy dimuat hanya lewat import() dinamis di dalam cabang import.meta.env.DEV', () => {
    const sumber = tanpaKomentar(readFileSync(join(SRC, 'index.jsx'), 'utf8'));
    assert.doesNotMatch(sumber, /import\s+[^'"]*from\s+['"][^'"]*mocks\/dummy/);
    const cabang = sumber.match(/if \(import\.meta\.env\.DEV\) \{([\s\S]*?)\n\}\n/);
    assert.ok(cabang, 'ada cabang DEV');
    assert.match(cabang[1], /await import\('\.\/mocks\/dummy\/pasangMockDummy'\)/);
    assert.equal(sumber.split('mocks/dummy').length - 1, 1, 'satu-satunya rujukan ke modul dummy');
    // Interceptor harus terpasang sebelum render pertama.
    assert.ok(sumber.indexOf("await import('./mocks/dummy/pasangMockDummy')") < sumber.indexOf('root.render('));
  });

  it('tidak memasang LocalizationProvider di akar (dipindah ke FullLayout)', () => {
    const sumber = readFileSync(join(SRC, 'index.jsx'), 'utf8');
    assert.doesNotMatch(sumber, /LocalizationProvider|x-date-pickers|date-fns/);
  });
});

describe('halaman publik (login, verifikasi dokumen, landing, aktivasi, galat)', () => {
  it('berkas akar ada', () => {
    for (const j of AKAR_PUBLIK) assert.ok(existsSync(j), REL(j));
  });

  it('jangkauan statis tiap halaman bebas pustaka berat, pemilih, dan dummy', () => {
    for (const akar of AKAR_PUBLIK) {
      const { paketLarang, lokalLarang } = periksa([akar]);
      assert.deepEqual({ akar: REL(akar), paketLarang, lokalLarang }, { akar: REL(akar), paketLarang: [], lokalLarang: [] });
    }
  });

  it('AuthLogin memuat petunjuk akun dummy hanya lewat import() dinamis di cabang DEV', () => {
    const sumber = tanpaKomentar(readFileSync(join(SRC, 'views/authentication/authForms/AuthLogin.jsx'), 'utf8'));
    assert.doesNotMatch(sumber, /^import .*mocks\/dummy/m);
    assert.match(sumber, /import\.meta\.env\.DEV \? lazy\(\(\) => import\('src\/mocks\/dummy\/DummyAkunHint'\)\) : null/);
  });
});

describe('pustaka PDF dimuat sesuai permintaan', () => {
  const semuaBerkas = readdirSync(SRC, { recursive: true })
    .filter((n) => /\.jsx?$/.test(n) && !/\.test\.js$/.test(n))
    .map((n) => n.split(sep).join('/'));

  it('tidak ada impor statis jspdf atau jspdf-autotable di luar mock dummy (yang hanya terjangkau dari cabang DEV)', () => {
    const pelanggar = semuaBerkas.filter((n) => !n.startsWith('mocks/dummy/')).filter((n) =>
      impotStatis(readFileSync(join(SRC, n), 'utf8')).some((p) => /^jspdf/.test(p)));
    assert.deepEqual(pelanggar, []);
  });

  it('pemakai ekspor PDF memanggil muatPustakaPdf di handler dan menampilkan galat muat', () => {
    const isi = readFileSync(join(SRC, 'views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx'), 'utf8');
    assert.match(isi, /import \{ muatPustakaPdf, PESAN_GAGAL_MUAT_PDF \} from 'src\/utils\/pustakaPdf'/);
    assert.match(isi, /const \{ jsPDF, autoTable \} = await muatPustakaPdf\(\);/);
    assert.match(isi, /setError\(PESAN_GAGAL_MUAT_PDF\)/);
    assert.match(isi, /disabled=\{isMemuatPdf\}/);
  });

  it('pembantu memuat lewat import() dinamis dan tidak menyimpan kegagalan muat', () => {
    const isi = readFileSync(join(SRC, 'utils/pustakaPdf.js'), 'utf8');
    assert.deepEqual(impotStatis(isi), []);
    assert.match(isi, /import\('jspdf'\)/);
    assert.match(isi, /import\('jspdf-autotable'\)/);
    assert.match(isi, /janji = null;\s*throw galat;/);
  });
});

describe('pemilih tanggal berada di bawah penyedia dasbor, bukan halaman publik', () => {
  it('FullLayout membungkus Outlet dengan PenyediaPemilih', () => {
    const isi = readFileSync(join(SRC, 'layouts/full/FullLayout.jsx'), 'utf8');
    assert.match(isi, /import PenyediaPemilih from 'src\/components\/forms\/pemilih\/PenyediaPemilih'/);
    assert.match(isi, /<PenyediaPemilih>\s*<Fragment key=\{generasiSesi\}>\s*<Outlet \/>\s*<\/Fragment>\s*<\/PenyediaPemilih>/);
  });

  it('FullLayout dimuat lazy dari Router, bukan statis', () => {
    const router = readFileSync(join(SRC, 'routes/Router.jsx'), 'utf8');
    assert.match(router, /const FullLayout = Loadable\(lazy\(\(\) => import\('\.\.\/layouts\/full\/FullLayout'\)\)\);/);
    assert.ok(!impotStatis(router).some((p) => /FullLayout/.test(p)));
  });

  it('tidak ada pemakai pemilih tanggal di halaman publik', () => {
    const publik = ['views/landing', 'views/authentication', 'views/verifikasi-dokumen', 'views/privacy-policy', 'apps/auth', 'apps/verifikasi-dokumen'];
    const semua = readdirSync(SRC, { recursive: true }).map((n) => n.split(sep).join('/')).filter((n) => /\.jsx?$/.test(n) && !/\.test\.js$/.test(n));
    const pelanggar = semua.filter((n) => publik.some((d) => n.startsWith(`${d}/`))).filter((n) =>
      impotStatis(readFileSync(join(SRC, n), 'utf8')).some((p) => /x-date-pickers|forms\/pemilih\/|pemilihDayjs|date-fns/.test(p)));
    assert.deepEqual(pelanggar, []);
  });
});

describe('penelusur impor (penjaga ini sendiri)', () => {
  const FS = {
    '/s/index.jsx': "import App from './App';\nimport { x } from 'react';",
    '/s/App.jsx': "import jsPDF from 'jspdf';\nexport default () => null;",
    '/s/lazy.jsx': "const A = import('jspdf');\nexport default A;",
    '/s/komentar.jsx': "// import jsPDF from 'jspdf';\n/* import a from 'jspdf-autotable'; */\nexport default 1;",
    '/s/banyak.jsx': "import {\n  a,\n  b,\n} from 'src/mocks/dummy/pasangMockDummy';\nexport * from './komentar';",
  };
  const baca = (j) => FS[j];
  const ada = (j) => j in FS;

  it('mengenali impor statis, termasuk sebaris-banyak, sisi-efek, dan re-ekspor; mengabaikan import() dan komentar', () => {
    assert.deepEqual(impotStatis("import 'x';\nexport { a } from './b';\nexport * from 'c';\nimport d, { e } from \"f\";"), ['x', './b', 'c', 'f']);
    assert.deepEqual(impotStatis(FS['/s/lazy.jsx']), []);
    assert.deepEqual(impotStatis(FS['/s/komentar.jsx']), []);
    assert.deepEqual(impotStatis(FS['/s/banyak.jsx']), ['src/mocks/dummy/pasangMockDummy', './komentar']);
  });

  it('mutan: impor statis jsPDF di berkas yang terjangkau terdeteksi sebagai paket terlarang', () => {
    const { paket } = jangkauanStatis(['/s/index.jsx'], { baca, ada });
    assert.equal(paket.get('jspdf'), '/s/App.jsx');
    assert.ok(DILARANG_PAKET.some((r) => r.test('jspdf')));
  });

  it('import() dinamis tidak ikut terjangkau', () => {
    const { paket, berkas } = jangkauanStatis(['/s/lazy.jsx'], { baca, ada });
    assert.equal(paket.size, 0);
    assert.equal(berkas.size, 1);
  });
});
