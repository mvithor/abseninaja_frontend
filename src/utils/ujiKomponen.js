/**
 * Alat uji sambungan komponen untuk `node:test` (tanpa DOM dan tanpa dependensi baru). Hanya dipakai berkas
 * `*.test.js`; tidak diimpor kode aplikasi sehingga tidak ikut bundel.
 *
 * - `muatModulUji` membundel modul sumber (JSX) dengan `esbuild` milik Vite. MUI, ikon, dan elemen tema diganti
 *   komponen kosong bernama sama; `react-router-dom`, `react-redux`, dan hook data TanStack dibaca dari
 *   `globalThis.__uji` yang diatur tiap uji (`useIsMutating` bernilai 0 bila tidak diatur). Modul lain, termasuk
 *   penyimpan kunci, berjalan sungguhan.
 * - `renderDangkal` menjalankan SATU komponen dengan hook tiruan: anak tidak dijalankan, tetapi prop yang
 *   diterimanya dapat dibaca dan dipanggil, sehingga sambungan antarkomponen teruji lewat perilaku.
 */

import { build } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR_SRC = fileURLToPath(new URL('..', import.meta.url));
const wajib = createRequire(import.meta.url);

const KAIT_REACT = [
  'useState', 'useReducer', 'useRef', 'useMemo', 'useCallback', 'useEffect', 'useLayoutEffect', 'useId', 'useSyncExternalStore',
  'useContext',
];

const sumberReact = () => `
const asli = require(${JSON.stringify(wajib.resolve('react'))});
const kait = {};
for (const nama of ${JSON.stringify(KAIT_REACT)}) {
  kait[nama] = (...argumen) => globalThis.__ujiKait[nama](...argumen);
}
module.exports = { ...asli, ...kait };
`;

const SUMBER_KOMPONEN = `
const gudang = globalThis.__ujiKomponen || (globalThis.__ujiKomponen = new Map());
const buat = (nama) => {
  if (!gudang.has(nama)) {
    const K = function () { return null; };
    Object.defineProperty(K, 'name', { value: nama });
    gudang.set(nama, K);
  }
  return gudang.get(nama);
};
const proksi = new Proxy(Function.prototype, {
  get: (sasaran, kunci) => {
    if (typeof kunci !== 'string' || kunci in sasaran) return sasaran[kunci];
    if (kunci === 'styled') return () => () => buat('Styled');
    if (kunci === 'useTheme') return () => ({
      palette: { mode: 'light', background: { paper: '#fff', default: '#fff' }, action: { hover: '#eee' }, divider: '#ddd', grey: { 50: '#fafafa', 900: '#111' }, text: {}, primary: {} },
      shadows: Array(25).fill('none'),
    });
    if (kunci === '__esModule') return undefined;
    return buat(kunci);
  },
});
module.exports = (nama) => {
  const K = function () { return null; };
  Object.defineProperty(K, 'name', { value: nama });
  Object.setPrototypeOf(K, proksi);
  return K;
};
`;

const SUMBER_ROUTER = `
const u = () => globalThis.__uji || {};
export const useNavigate = () => u().navigate || (() => {});
export const useParams = () => u().params || {};
export const useSearchParams = () => u().searchParams || [new URLSearchParams(), () => {}];
export const useLocation = () => u().location || { pathname: '/', search: '' };
export const useOutletContext = () => u().outletContext || {};
export const Navigate = function Navigate() { return null; };
export const Outlet = function Outlet() { return null; };
export const Link = function Link() { return null; };
`;

const SUMBER_REDUX = `
const u = () => globalThis.__uji || {};
export const useDispatch = () => u().dispatch || (() => {});
export const useSelector = (pilih) => pilih(u().state || { user: {} });
`;

const sumberQuery = () => {
  const inti = createRequire(wajib.resolve('@tanstack/react-query')).resolve('@tanstack/query-core');
  return `
const inti = require(${JSON.stringify(inti)});
const u = () => globalThis.__uji;
// Instans onlineManager milik tiap bundel (esbuild menyalin query-core ke dalamnya): uji mengubah status daring lewat daftar ini.
(globalThis.__onlineManagerUji ||= []).push(inti.onlineManager);
module.exports = {
  QueryClient: inti.QueryClient,
  QueryObserver: inti.QueryObserver,
  onlineManager: inti.onlineManager,
  keepPreviousData: inti.keepPreviousData,
  useQueryClient: () => u().queryClient,
  QueryClientProvider: function QueryClientProvider() { return null; },
  useQuery: (opsi) => u().useQuery(opsi),
  // Bawaan: tiap kueri lewat useQuery tiruan, supaya uji lama tidak perlu tahu.
  useQueries: ({ queries }) => (u().useQueries ? u().useQueries(queries) : queries.map((q) => u().useQuery(q))),
  useInfiniteQuery: (opsi) => u().useInfiniteQuery(opsi),
  // Tanpa bawaan: mutasi tiruan yang diam membuat uji lolos tanpa memeriksa pengiriman.
  useMutation: (opsi) => {
    if (!u().useMutation) throw new Error('ujiKomponen: komponen ini memakai useMutation, sediakan __uji.useMutation');
    return u().useMutation(opsi);
  },
  useIsMutating: (saringan) => u().useIsMutating?.(saringan) ?? 0,
};
`;
};

const pluginTiruan = (tiruan) => ({
  name: 'tiruan-uji',
  setup(b) {
    const daftar = Object.entries(tiruan);
    daftar.forEach(([pola], i) => {
      b.onResolve({ filter: new RegExp(pola) }, () => ({ path: String(i), namespace: 'uji-khusus' }));
    });
    b.onLoad({ filter: /.*/, namespace: 'uji-khusus' }, (arg) => ({
      contents: daftar[Number(arg.path)][1], loader: 'js', resolveDir: AKAR_SRC,
    }));

    b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'uji-pustaka' }));
    b.onResolve({ filter: /^react-router-dom$/ }, () => ({ path: 'router', namespace: 'uji-pustaka' }));
    b.onResolve({ filter: /^react-redux$/ }, () => ({ path: 'redux', namespace: 'uji-pustaka' }));
    b.onResolve({ filter: /^@tanstack\/react-query$/ }, () => ({ path: 'query', namespace: 'uji-pustaka' }));
    b.onLoad({ filter: /.*/, namespace: 'uji-pustaka' }, (arg) => {
      const isi = {
        react: sumberReact, router: () => SUMBER_ROUTER, redux: () => SUMBER_REDUX, query: sumberQuery,
      }[arg.path]();
      return { contents: isi, loader: 'js', resolveDir: AKAR_SRC };
    });

    b.onResolve({ filter: /^(@mui\/|@tabler\/|@yudiel\/)|theme-elements\/Custom/ }, (arg) => ({
      path: arg.path.split('/').pop(), namespace: 'uji-komponen',
    }));
    b.onResolve({ filter: /^uji:pabrik$/ }, () => ({ path: 'pabrik', namespace: 'uji-pabrik' }));
    b.onLoad({ filter: /.*/, namespace: 'uji-pabrik' }, () => ({ contents: SUMBER_KOMPONEN, loader: 'js' }));
    b.onLoad({ filter: /.*/, namespace: 'uji-komponen' }, (arg) => ({
      contents: `module.exports = require('uji:pabrik')(${JSON.stringify(arg.path)});`, loader: 'js',
    }));
  },
});

/**
 * @param {Record<string, string>} modul nama -> spesifikasi `src/...`
 * @param {{ tiruan?: Record<string, string>, env?: Record<string, unknown> }} opsi `tiruan`: pola regex spesifikasi impor ->
 *   sumber pengganti; `env`: menimpa `import.meta.env` (bawaan DEV false, seperti build produksi)
 * @returns {Promise<Record<string, any>>} nama -> ruang nama modul
 */
export async function muatModulUji(modul, { tiruan = {}, env = {} } = {}) {
  const keluar = join(mkdtempSync(join(tmpdir(), 'uji-komponen-')), 'bundel.cjs');
  const isi = Object.entries(modul)
    .map(([nama, jalur]) => `export * as ${nama} from ${JSON.stringify(jalur)};`)
    .join('\n');
  await build({
    stdin: { contents: isi, resolveDir: AKAR_SRC, loader: 'js' },
    outfile: keluar,
    bundle: true,
    format: 'cjs',
    platform: 'node',
    jsx: 'automatic',
    keepNames: true,
    logLevel: 'silent',
    alias: { src: AKAR_SRC.replace(/\/$/, '') },
    define: { 'import.meta.env': JSON.stringify({ DEV: false, VITE_API_URL: 'http://api.tiruan.test', ...env }) },
    loader: { '.png': 'empty', '.jpg': 'empty', '.svg': 'empty', '.css': 'empty' },
    plugins: [pluginTiruan(tiruan)],
  });
  return wajib(keluar);
}

const depsSama = (a, b) => Array.isArray(a) && Array.isArray(b)
  && a.length === b.length && a.every((nilai, i) => Object.is(nilai, b[i]));

/** Menjalankan satu komponen (atau hook yang dibungkus fungsi) dengan hook tiruan. */
export function renderDangkal(komponen, props = {}) {
  const fungsi = typeof komponen === 'function' ? komponen : komponen.type;
  const slot = [];
  let urut = 0;
  let kotor = false;
  let efek = [];

  const kait = {
    useState(awal) {
      const n = urut++;
      if (!slot[n]) {
        const isi = { nilai: typeof awal === 'function' ? awal() : awal };
        isi.setel = (v) => {
          const baru = typeof v === 'function' ? v(isi.nilai) : v;
          if (!Object.is(baru, isi.nilai)) { isi.nilai = baru; kotor = true; }
        };
        slot[n] = isi;
      }
      return [slot[n].nilai, slot[n].setel];
    },
    useReducer(reducer, awal, init) {
      const n = urut;
      const [nilai, setel] = kait.useState(init ? () => init(awal) : awal);
      slot[n].reducer = reducer;
      slot[n].kirim ??= (aksi) => setel((lama) => slot[n].reducer(lama, aksi));
      return [nilai, slot[n].kirim];
    },
    useRef(awal) {
      const n = urut++;
      slot[n] ??= { current: awal };
      return slot[n];
    },
    useMemo(buat, deps) {
      const n = urut++;
      if (!slot[n] || !depsSama(slot[n].deps, deps)) slot[n] = { deps, nilai: buat() };
      return slot[n].nilai;
    },
    useCallback(fn, deps) {
      return kait.useMemo(() => fn, deps);
    },
    useEffect(jalankan, deps) {
      const n = urut++;
      slot[n] ??= { deps: null, bersih: undefined };
      const isi = slot[n];
      if (deps === undefined || !depsSama(isi.deps, deps)) {
        isi.deps = deps;
        efek.push(() => { isi.bersih?.(); isi.bersih = jalankan(); });
      }
    },
    useId() {
      return `uji-${urut++}`;
    },
    useSyncExternalStore(_langgan, ambil) {
      return ambil();
    },
    // Tanpa penyedia di render dangkal: nilai bawaan konteks, atau `__uji.konteks` bila uji memberinya.
    useContext(konteks) {
      return globalThis.__uji?.konteks ?? konteks._currentValue;
    },
  };
  kait.useLayoutEffect = kait.useEffect;

  let propsKini = props;
  const render = (propsBaru) => {
    if (propsBaru) propsKini = propsBaru;
    let pohon = null;
    let putaran = 0;
    do {
      kotor = false;
      urut = 0;
      efek = [];
      globalThis.__ujiKait = kait;
      pohon = fungsi(propsKini);
      efek.forEach((fn) => fn());
      putaran += 1;
      if (putaran > 30) throw new Error('renderDangkal: render tidak stabil');
    } while (kotor);
    return pohon;
  };
  render();
  // Membongkar komponen: menjalankan pembersih semua efek, seperti saat halaman dilepas.
  const bongkar = () => { slot.forEach((isi) => { if (isi && typeof isi.bersih === 'function') { isi.bersih(); isi.bersih = undefined; } }); };
  return { render, bongkar };
}

/** Membuka `Dropdown` nyata dari elemennya lalu mengklik satu butir; tanpa `nilai` berarti butir yang sedang terpasang. */
export function pilihButirDropdown(elemen, nilai) {
  const d = renderDangkal(elemen.type, elemen.props);
  cariSemua(d.render(), (el) => el.props.role === 'combobox' && el.props.onClick)[0].props.onClick();
  cariSemua(d.render(), (el) => el.props.role === 'option'
    && (nilai === undefined ? el.props['aria-selected'] : el.props.id.endsWith(`-o-${nilai}`)))[0].props.onClick();
}

const adalahElemen = (nilai) => Boolean(nilai) && typeof nilai === 'object' && Boolean(nilai.$$typeof);

export function namaElemen(elemen) {
  let tipe = elemen?.type;
  while (tipe && typeof tipe === 'object') tipe = tipe.type ?? tipe.render;
  if (typeof tipe === 'string') return tipe;
  return tipe?.displayName || tipe?.name || '';
}

/** Semua elemen pada pohon (termasuk yang dikirim lewat prop selain `children`) yang cocok. */
export function cariSemua(pohon, cocok) {
  const hasil = [];
  const telusuri = (nilai) => {
    if (Array.isArray(nilai)) { nilai.forEach(telusuri); return; }
    if (!adalahElemen(nilai)) return;
    if (cocok(nilai, namaElemen(nilai))) hasil.push(nilai);
    Object.values(nilai.props ?? {}).forEach(telusuri);
  };
  telusuri(pohon);
  return hasil;
}

export function cariNama(pohon, nama) {
  return cariSemua(pohon, (_el, n) => n === nama)[0] ?? null;
}

/** Teks yang berada langsung pada pohon (anak komponen lokal tidak diperluas). */
export function teksPohon(pohon) {
  if (Array.isArray(pohon)) return pohon.map(teksPohon).join('');
  if (typeof pohon === 'string' || typeof pohon === 'number') return String(pohon);
  if (!adalahElemen(pohon)) return '';
  return teksPohon(pohon.props?.children);
}
