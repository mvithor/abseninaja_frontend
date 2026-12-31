// Portal orang tua punya tata letak sendiri (tidak lewat SidebarItems), jadi penyaring `requiredFiturAktif` tidak berjalan di
// sana. Uji ini menjaga bahwa portal itu tidak memuat tautan ke halaman berfitur, dan bahwa pendaftaran portal wali tidak
// memunculkan menu berfitur yang mati di sidebar portal lain. Berkas menu dan tata letak yang dipakai adalah berkas NYATA.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { getUserPortals } from '../../portals/registry.js';
import { fiturAktifUntukMenu } from '../../utils/sekolahSesi.js';
import { susunMenuPortal } from '../full/vertical/sidebar/menuSekolah.js';

const SIDEBAR = 'src/layouts/full/vertical/sidebar';
const MENU = {
  'admin-sekolah': 'MenuItemsAdminSekolah', 'kepala-sekolah': 'MenuItemsKepalaSekolah', guru: 'MenuItemsGuruSekolah',
  'guru-bk': 'MenuItemsGuruBk', 'waka-kurikulum': 'MenuItemsWakaKurikulum', 'presensi-pegawai': 'MenuItemsPresensiPegawai',
};

let menu;
let m;

before(async () => {
  m = await muatModulUji({
    tata: 'src/layouts/wali/LayoutWali.jsx',
    ...Object.fromEntries(Object.values(MENU).map((berkas) => [berkas, `${SIDEBAR}/${berkas}.jsx`])),
  }, {
    tiruan: { 'useLogout$': 'export default () => () => {};' },
  });
  menu = Object.fromEntries(Object.entries(MENU).map(([portal, berkas]) => [portal, m[berkas].default]));
});

const rata = (daftar) => daftar.flatMap((item) => [item, ...rata(item.children ?? [])]);
const hrefBerfitur = () => Object.values(menu).flatMap(rata).filter((i) => i.requiredFiturAktif).map((i) => i.href);

/** Menu sidebar seperti disusun SidebarItems untuk pengguna ini. */
const sidebar = (user) => rata(getUserPortals(user).flatMap(
  (portal) => susunMenuPortal(portal.key, menu[portal.key] ?? [], { fiturAktif: fiturAktifUntukMenu(user) }),
));

const WALI = { role: 'wali siswa', name: 'Wali', daftarPersona: [], fiturAktif: [], fiturAktifDiketahui: true };

describe('portal orang tua dan menu berfitur', () => {
  it('kontrol: ada menu berfitur yang dijaga', () => {
    assert.ok(hrefBerfitur().length >= 1, JSON.stringify(hrefBerfitur()));
  });

  it('tata letak wali yang dirender hanya menautkan halaman portal wali, tidak satu pun halaman berfitur', () => {
    globalThis.__uji = {
      state: { user: WALI, customizer: {} },
      location: { pathname: '/dashboard/wali', search: '' },
      useQuery: () => ({ data: undefined }),
    };
    // Tata letak memakai kerangka bersama: tautannya ada pada menu dan bilah atas yang diberikan ke kerangka itu.
    const { portal } = renderDangkal(m.tata.default, {}).render().props;
    let butir;
    renderDangkal(() => { butir = portal.useMenu(); return null; });
    const bilah = renderDangkal(portal.Bilah, { desktop: false, ponsel: true }).render();
    const tautan = [
      portal.akar,
      ...rata(butir).map((i) => i.href).filter(Boolean),
      ...cariSemua(bilah, (el) => typeof el.props.to === 'string').map((el) => el.props.to),
    ];
    assert.ok(tautan.length >= 5, `menu samping terender (${tautan.length})`);
    assert.deepEqual(tautan.filter((to) => !to.startsWith('/dashboard/wali')), []);
    assert.deepEqual(tautan.filter((to) => hrefBerfitur().includes(to)), []);
  });

  it('akun wali hanya memegang portal wali dan tidak mendapat menu sidebar portal pegawai', () => {
    assert.deepEqual(getUserPortals(WALI).map((p) => p.key), ['wali']);
    assert.deepEqual(sidebar(WALI), []);
  });

  it('fitur mati tetap menyembunyikan menunya di sidebar kepala sekolah', () => {
    const akun = [
      { role: 'pegawai', daftarPersona: [{ kode: 'kepala_sekolah' }] },
    ];
    akun.forEach((dasar) => {
      const hidup = sidebar({ ...dasar, fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: true });
      const mati = sidebar({ ...dasar, fiturAktif: [], fiturAktifDiketahui: true });
      assert.ok(hidup.some((i) => hrefBerfitur().includes(i.href)), `${dasar.role}: kontrol positif`);
      assert.deepEqual(mati.filter((i) => hrefBerfitur().includes(i.href)), [], dasar.role);
    });
  });
});
