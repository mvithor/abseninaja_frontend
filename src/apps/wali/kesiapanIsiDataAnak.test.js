// "Isi Data Anak" memanggil /api/v1/wali/*. Selama `ISI_DATA_ANAK_SIAP` (navWali.js) mati, fitur
// itu tidak boleh terjangkau: tanpa butir menu, tanpa tautan, rutenya kembali ke beranda, dan tidak ada permintaan /wali/.
// Kedua keadaan penanda diuji pada Router, Beranda, tata letak, dan halaman Lainnya yang NYATA; hanya nilai penandanya yang
// dipaksa di salinan bundel, dan klien HTTP serta data pemantauan yang ditiru.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

const SUMBER_NAV = readFileSync(new URL('./navWali.js', import.meta.url), 'utf8');
const POLA_PENANDA = /ISI_DATA_ANAK_SIAP = (true|false);/;
const URL_WALI = '/dashboard/wali';
const menujuIsiData = (to) => /^\/dashboard\/wali\/(data-anak|isi)(\/|$)/.test(to);

const TIRUAN_HTTP = `
const catat = (metode) => async (url) => {
  globalThis.__panggilan.push(metode + ' ' + url);
  return { data: { data: [{ id: 'a1', nama: 'Anak', total_bagian: 4, bagian_lengkap: 1 }] } };
};
export default { get: catat('GET'), put: catat('PUT'), post: catat('POST') };
`;
// Seluruh hook pemantauan diganti (Router membundel semua halaman wali); daftar namanya diambil dari berkas aslinya.
const HOOK_PANTAU = [...readFileSync(new URL('../../components/wali-mobile/useMobileWali.js', import.meta.url), 'utf8')
  .matchAll(/^export const (use\w+)/gm)].map((cocok) => cocok[1]);
// Router.jsx menjangkau lebih banyak ekspor react-router daripada tiruan bawaan alat uji.
const TIRUAN_ROUTER = `
const u = () => globalThis.__uji || {};
export const Navigate = function Navigate() { return null; };
export const Outlet = function Outlet() { return null; };
export const Link = function Link() { return null; };
export const NavLink = function NavLink() { return null; };
export const useNavigate = () => (to) => { globalThis.__navigasi.push(to); };
export const useParams = () => ({});
export const useLocation = () => u().location;
export const useSearchParams = () => [new URLSearchParams(), () => {}];
export const useOutletContext = () => ({});
export const matchPath = () => null;
`;

const muat = (siap) => muatModulUji({
  nav: 'src/apps/wali/navWali',
  router: 'src/routes/Router.jsx',
  beranda: 'src/views/apps/wali/BerandaWali.jsx',
  lainnya: 'src/views/apps/wali/LainnyaWali.jsx',
  tata: 'src/layouts/wali/LayoutWali.jsx',
}, {
  tiruan: {
    '^react-router-dom$': TIRUAN_ROUTER,
    'apps/wali/navWali$': SUMBER_NAV.replace(POLA_PENANDA, `ISI_DATA_ANAK_SIAP = ${siap};`),
    'utils/axiosInstance$': TIRUAN_HTTP,
    'wali-mobile/sesiMobile$': 'export const useSesiMobile = () => globalThis.__sesiPantau; export const potretSesiMobile = () => null;',
    'wali-mobile/useMobileWali$': HOOK_PANTAU.map((n) => `export const ${n} = () => ({ data: undefined });`).join('\n'),
    'useLogout$': 'export default () => () => {};',
    // Kerangka bersama punya ujinya sendiri; di sini hanya menu yang diterimanya yang dibaca (tautanTata).
    'admin-sekolah/KerangkaAdmin$': 'export default function KerangkaAdmin() { return null; }',
    // Memakai React context, yang tidak dijalankan alat uji; anaknya tetap terbaca lewat prop `children`.
    'glass/PanggungGlass$': 'export default function PanggungGlass() { return null; }',
    'glassContext$': 'export const useGlass = () => true; export const GlassContext = { Provider: () => null };',
  },
});

const siapkanLingkungan = (statusSesi) => {
  globalThis.__panggilan = [];
  globalThis.__sesiPantau = { status: statusSesi, timeZone: 'Asia/Jakarta' };
  globalThis.__uji = {
    state: { user: { role: 'wali siswa', name: 'Wali' }, customizer: {} },
    location: { pathname: URL_WALI, search: '' },
    // Seperti TanStack: query yang aktif menjalankan queryFn-nya, jadi permintaan jaringan benar-benar tercatat.
    useQuery: (opsi) => {
      if (opsi.enabled !== false) opsi.queryFn();
      return { data: undefined, isPending: true, isError: false };
    },
  };
};

/**
 * Merender komponen beserta semua komponen lokal di bawahnya; mengembalikan setiap tujuan: prop `to`, dan tujuan `navigate`
 * yang dipanggil `onClick` (menu "Lainnya" di desktop berpindah dengan cara itu).
 */
const tautanDari = (Komponen) => {
  const tujuan = [];
  const telusuri = (komponen, props) => {
    const pohon = renderDangkal(komponen, props).render();
    cariSemua(pohon, () => true).forEach((el) => {
      if (typeof el.props.to === 'string') tujuan.push(el.props.to);
      if (typeof el.props.onClick === 'function') el.props.onClick({ currentTarget: null });
      // Komponen tiruan (MUI, ikon) mengembalikan null, jadi aman ikut dijalankan. Komponen kelas (Helmet) dilewati.
      if (typeof el.type === 'function' && !el.type.prototype?.isReactComponent) telusuri(el.type, el.props);
    });
  };
  globalThis.__navigasi = [];
  telusuri(Komponen, {});
  return [...tujuan, ...globalThis.__navigasi];
};

/** Tautan tata letak: menu samping dan bilah atas yang diberikan ke kerangka bersama; lencananya ikut dijalankan. */
const tautanTata = (m) => {
  const { portal } = renderDangkal(m.tata.default).render().props;
  let butir;
  renderDangkal(() => { butir = portal.useMenu(); portal.useHitungan(); return null; });
  const bilah = cariSemua(renderDangkal(portal.Bilah, { desktop: false }).render(), (el) => typeof el.props.to === 'string');
  return [...butir.map((i) => i.href).filter(Boolean), ...bilah.map((el) => el.props.to)];
};
const tautanSemuaHalaman = (m) => [
  () => tautanDari(m.beranda.default), () => tautanTata(m), () => tautanDari(m.lainnya.default),
];

const ruteWali = (m) => m.router.default
  .find((r) => r.path === URL_WALI).children[0].children;
const elemenRute = (m, path) => ruteWali(m).find((r) => r.path === path).element;

/** Nama halaman di balik `Loadable(lazy(...))`. */
const namaHalaman = async (elemen) => {
  const malas = elemen.type(elemen.props).props.children.type;
  for (;;) {
    try {
      return malas._init(malas._payload).name;
    } catch (janji) {
      if (typeof janji?.then !== 'function') throw janji;
      await janji;
    }
  }
};

const muatSemua = (tujuanRender) => ['aktif', 'kosong'].flatMap((statusSesi) => {
  siapkanLingkungan(statusSesi);
  return tujuanRender();
});

it('penanda bawaan hidup, dan ditulis di satu tempat', () => {
  assert.equal(SUMBER_NAV.match(POLA_PENANDA)?.[1], 'true');
});

describe('penanda mati', () => {
  let m;
  before(async () => { m = await muat(false); });

  it('menu tidak memuat butir data-anak', () => {
    assert.equal(m.nav.MENU_WALI.some((x) => x.kode === 'data-anak'), false);
    assert.ok(m.nav.MENU_WALI.length >= 9, 'butir lain tetap ada');
  });

  it('rute data-anak dan isi mengalihkan ke beranda wali', () => {
    ['data-anak', 'isi/:siswaId/:bagian'].forEach((path) => {
      const elemen = elemenRute(m, path);
      assert.equal(elemen.type.name, 'Navigate', path);
      assert.deepEqual(elemen.props, { to: URL_WALI, replace: true }, path);
    });
  });

  it('beranda, tata letak, dan halaman Lainnya tidak menautkannya', () => {
    tautanSemuaHalaman(m).forEach((ambil) => {
      const tautan = muatSemua(ambil);
      assert.ok(tautan.length >= 4, `tautan lain tetap terender (${tautan.length})`);
      assert.deepEqual(tautan.filter(menujuIsiData), []);
    });
  });

  it('beranda dan tata letak (lencana, bilah atas) tidak meminta apa pun ke /api/v1/wali/', () => {
    muatSemua(() => tautanDari(m.beranda.default));
    muatSemua(() => tautanTata(m));
    assert.deepEqual(globalThis.__panggilan, []);
    siapkanLingkungan('aktif');
    tautanDari(m.beranda.default);
    assert.deepEqual(globalThis.__panggilan, []);
  });
});

describe('penanda hidup: fitur kembali utuh', () => {
  let m;
  before(async () => { m = await muat(true); });

  it('menu memuat butir data-anak', () => {
    assert.equal(m.nav.MENU_WALI.filter((x) => x.kode === 'data-anak').length, 1);
  });

  it('rute memuat halaman aslinya', async () => {
    assert.equal(await namaHalaman(elemenRute(m, 'data-anak')), 'DataAnakWali');
    assert.equal(await namaHalaman(elemenRute(m, 'isi/:siswaId/:bagian')), 'IsiDataWali');
  });

  it('beranda, tata letak, dan halaman Lainnya menautkannya', () => {
    tautanSemuaHalaman(m).forEach((ambil) => {
      assert.ok(muatSemua(ambil).some(menujuIsiData));
    });
  });

  it('seluruh portal wali hanya untuk peran wali siswa, dan peran lain tidak pernah memanggil /api/v1/wali/', () => {
    assert.deepEqual(m.router.default.find((r) => r.path === URL_WALI).element.props.allowedRoles, ['wali siswa']);
    ['pegawai', 'admin sekolah', 'super admin', 'siswa'].forEach((role) => {
      siapkanLingkungan('aktif');
      globalThis.__uji.state = { user: { role, userId: 5 } };
      tautanDari(m.beranda.default);
      assert.deepEqual(globalThis.__panggilan, [], role);
    });
  });

  it('beranda memuat daftar anak dari /api/v1/wali/anak pada kedua keadaan sesi pemantauan', () => {
    ['aktif', 'kosong'].forEach((statusSesi) => {
      siapkanLingkungan(statusSesi);
      tautanDari(m.beranda.default);
      // Alat uji merender tiap komponen lebih dari sekali, jadi yang dibandingkan adalah permintaan uniknya.
      // Ditambah satu permintaan ringkasan gabungan (404 di server lama, lalu tidak diulang); keduanya tidak per anak.
      assert.deepEqual([...new Set(globalThis.__panggilan)].sort(), ['GET /api/v1/wali/anak', 'GET /api/v1/wali/beranda'], statusSesi);
    });
  });
});
