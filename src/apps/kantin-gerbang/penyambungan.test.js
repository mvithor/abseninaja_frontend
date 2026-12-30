// Sambungan yang menghubungkan gerbang kantin ke kerangka portal: tanpa satu pun di antaranya, menu hilang atau salah
// sementara uji aturan dan komponennya tetap lulus.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

const A = '/dashboard/admin-sekolah';
const RIWAYAT = [`${A}/admin-kantin`, `${A}/kantin/pencairan`, `${A}/kantin/transaksi`];
const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const MATI = {
  role: 'admin sekolah', userId: 5, accessToken: token, sekolahNama: 'SMK Uji', fiturAktif: [], fiturAktifDiketahui: true,
};
const UNIT = { items: [{ id: 1 }], pagination: { total: 1 } };

let m;
before(async () => {
  m = await muatModulUji({
    tata: 'src/layouts/wali/LayoutWali.jsx',
    penyedia: 'src/apps/kantin-gerbang/PenyediaKantinWali.jsx',
    kerangka: 'src/layouts/admin-sekolah/KerangkaAdmin.jsx',
    menuAdmin: 'src/layouts/admin-sekolah/useMenuAdmin.js',
    sidebar: 'src/layouts/full/vertical/sidebar/SidebarItems.jsx',
    cari: 'src/layouts/full/vertical/header/SearchAdminSekolah.jsx',
  }, {
    tiruan: {
      '^react-router$': 'export const useLocation = () => globalThis.__uji.location;',
      '(^|/)DaftarMenuSidebar$': 'export default function DaftarMenuSidebar() { return null; }',
      'useAksesLad$': 'export default () => ({ boleh: false });',
      'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      // Tema admin butuh tema MUI utuh; yang diuji di sini hanya bungkus halamannya.
      'theme/admin/susunTemaAdmin(\\.js)?$': 'export const susunTemaAdmin = () => ({ admin: { warna: {} } });',
      '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => ({ palette: { mode: 'light', text: {}, background: {}, action: {}, grey: [] } }); module.exports = m;",
    },
  });
});

const hrefKantin = (menu) => menu.flatMap((i) => [i.href, ...hrefKantin(i.children ?? [])])
  .filter((h) => h && /kantin/.test(h)).toSorted();
const pasang = (unit) => {
  globalThis.__uji = {
    state: { user: MATI, customizer: {} },
    location: { pathname: A },
    dispatch: () => {},
    useQuery: (o) => ({ data: o.queryKey[0] === 'admin-sekolah-kantin-unit' ? unit : undefined }),
  };
};

describe('mode riwayat diteruskan ke menu', () => {
  it('menu kerangka admin (useMenuAdmin)', () => {
    for (const [unit, harapan] of [[UNIT, RIWAYAT], [undefined, []]]) {
      pasang(unit);
      let menu;
      renderDangkal(() => { menu = m.menuAdmin.default(); return null; });
      assert.deepEqual(hrefKantin(menu), harapan);
    }
  });

  it('sidebar lama (SidebarItems)', () => {
    for (const [unit, harapan] of [[UNIT, RIWAYAT], [undefined, []]]) {
      pasang(unit);
      assert.deepEqual(hrefKantin(renderDangkal(m.sidebar.default).render().props.menuItems), harapan);
    }
  });

  it('pencarian header lama membaca daftar unit dari cache tanpa meminta', () => {
    for (const [unit, harapan] of [[UNIT, RIWAYAT], [undefined, []]]) {
      const dibaca = [];
      globalThis.__uji = {
        state: { user: MATI },
        queryClient: {
          getQueryState: () => undefined,
          getQueryData: (kunci) => { dibaca.push(kunci); return kunci[0] === 'admin-sekolah-kantin-unit' ? unit : undefined; },
        },
        useQuery: () => assert.fail('header tidak boleh meminta data sendiri'),
      };
      const hasil = cariSemua(renderDangkal(m.cari.default).render(), (_el, n) => n === 'ListItemButton').map((el) => el.props.to);
      assert.deepEqual(hasil.filter((h) => /kantin/.test(h)).toSorted(), harapan);
      assert.ok(dibaca.some((k) => k.join() === 'admin-sekolah-kantin-unit,5,semua-tautan'));
    }
  });
});

describe('penyedia kantin wali terpasang pada portal', () => {
  it('tata letak wali memakai PenyediaKantinWali', () => {
    globalThis.__uji = { state: { user: { role: 'wali siswa' } }, location: { pathname: '/dashboard/wali' } };
    const { portal } = renderDangkal(m.tata.default, {}).render().props;
    assert.equal(portal.Penyedia, m.penyedia.default);
  });

  it('kerangka bersama membungkus isi halaman dengan Penyedia portal', () => {
    const Penyedia = () => null;
    const Halaman = () => null;
    globalThis.__uji = { state: { user: { role: 'wali siswa' }, customizer: {} }, dispatch: () => {} };
    const portal = {
      akar: '/dashboard/wali', useMenu: () => [], useHitungan: () => ({}), jalurMenu: () => [], labelAkun: () => '', labelMenu: 'Menu',
      isiDesain: () => true, tanpaJejak: true, Bilah: () => null, Penyedia,
    };
    const pohon = renderDangkal(m.kerangka.default, { portal, halaman: { type: Halaman, props: {} } }).render();
    const [bungkus] = cariSemua(pohon, (el) => el.type === Penyedia);
    assert.equal(bungkus?.props.children.type, Halaman);
  });
});
