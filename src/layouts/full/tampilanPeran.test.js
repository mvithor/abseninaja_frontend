// Admin kantin dan Super Admin (29 Des): tanpa foto profil contoh, tanpa panel pengaturan tampilan, dan preferensi
// tersimpan di peramban tidak mengubah tampilan mereka. Peran lain tidak berubah.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { pilihTampilan, tampilanUntukPeran } from '../../store/customizer/tampilanPeran.js';

const DIRAPIKAN = ['super admin', 'admin kantin'];
const LAIN = ['admin sekolah', 'pegawai', 'guru mandiri', 'admin mitra industri', undefined];
const TERSIMPAN = Object.freeze({
  activeMode: 'dark', activeTheme: 'ORANGE_THEME', activeDir: 'rtl', isLayout: 'full', isHorizontal: true, borderRadius: 24,
  isCardShadow: false, isCollapse: true, isLanguage: 'en', MiniSidebarWidth: 87, TopbarHeight: 70,
});
const BAKU = {
  activeMode: 'light', activeTheme: 'BLUE_THEME', activeDir: 'ltr', isLayout: 'boxed', isHorizontal: false, borderRadius: 7,
  isCardShadow: true,
};
const state = (role, tampilan = TERSIMPAN) => ({ user: { role, name: 'Budi Santoso' }, customizer: tampilan });
// Menu tidak diciutkan: tema tiruan tanpa breakpoint.
const TERBENTANG = Object.freeze({ ...TERSIMPAN, isCollapse: false });
const KARTU = ['AppCard', 'BaseCard', 'BlankCard', 'DashboardCard', 'DashboardWidgetCard', 'ParentCard'];

let m;
before(async () => {
  const kosong = (nama) => `export default function ${nama}() { return null; }`;
  m = await muatModulUji({
    tata: 'src/layouts/full/FullLayout.jsx',
    menuProfil: 'src/layouts/full/vertical/header/ProfileMenu.jsx',
    profil: 'src/layouts/full/vertical/sidebar/SidebarProfile/Profile.jsx',
    logo: 'src/layouts/full/shared/logo/Logo.jsx',
    tema: 'src/theme/Theme.jsx',
    ...Object.fromEntries(KARTU.map((n) => [n, `src/components/shared/${n}.jsx`])),
  }, {
    tiruan: {
      'user-1\\.jpg$': "export default 'foto-contoh.jpg';",
      'vertical/header/Header$': kosong('Header'),
      'horizontal/header/Header$': kosong('HeaderMendatar'),
      'vertical/sidebar/Sidebar$': kosong('Sidebar'),
      'customizer/Customizer$': kosong('Customizer'),
      'navbar/Navbar$': kosong('Navbar'),
      'useKonteks$': 'export default () => {};',
      'usePemantauPortal$': 'export default () => {};',
      'useGenerasiSesi$': 'export default () => 0;',
      'PenyediaPemilih$': kosong('PenyediaPemilih'),
      'layouts/(admin-sekolah|kepala-sekolah|guru-sekolah|waka-kurikulum|guru-bk)/Kerangka\\w+$': kosong('Kerangka'),
      'useLogout$': 'export default () => () => {};',
      '(^|/)susunTema\\.js$': 'export const susunTema = (opsi) => opsi;',
      'glass/glassContext$': 'export const useGlass = () => false;',
    },
  });
});

const render = (komponen, role, props, tampilan) => {
  globalThis.__uji = { state: state(role, tampilan), location: { pathname: '/akun/ganti-password' }, queryClient: {} };
  return renderDangkal(komponen, props).render();
};
// Avatar milik akun (bukan ikon pada tautan profil).
const avatar = (pohon) => cariSemua(pohon, (_el, n) => n === 'Avatar').filter((el) => el.props.alt === 'Budi Santoso');

describe('preferensi tampilan tersimpan', () => {
  it('peran dirapikan memakai tampilan baku; ciutkan menu tetap; sumber tidak ditimpa', () => {
    for (const role of DIRAPIKAN) {
      const hasil = pilihTampilan(state(role));
      assert.deepEqual(hasil, { ...TERSIMPAN, ...BAKU }, role);
      assert.equal(pilihTampilan(state(role)), hasil, 'rujukan tetap supaya useSelector tidak merender ulang');
    }
    assert.equal(TERSIMPAN.activeMode, 'dark');
    assert.equal(tampilanUntukPeran(undefined, 'super admin'), undefined);
  });

  it('peran lain menerima preferensinya apa adanya', () => {
    for (const role of LAIN) assert.equal(pilihTampilan(state(role)), TERSIMPAN, String(role));
  });

  it('tema, logo, dan kartu memakai tampilan yang sama', () => {
    const dokumenLama = globalThis.document;
    globalThis.document = {};
    try {
      for (const role of [...DIRAPIKAN, 'pegawai']) {
        const baku = DIRAPIKAN.includes(role);
        globalThis.__uji = { state: state(role) };
        let tema;
        renderDangkal(() => { tema = m.tema.ThemeSettings(); return null; });
        assert.deepEqual(
          [tema.mode, tema.namaTema, tema.borderRadius, tema.direction],
          baku ? ['light', 'BLUE_THEME', 7, 'ltr'] : ['dark', 'ORANGE_THEME', 24, 'rtl'], role,
        );
        assert.equal(globalThis.document.dir, baku ? 'ltr' : 'rtl');
        assert.equal(cariNama(render(m.logo.default, role), 'LogoAbseninaja').props.putih, !baku, role);
        for (const nama of KARTU) {
          const kartu = cariNama(render(m[nama].default, role, { title: 'Judul', children: 'isi' }), 'Card');
          assert.equal(kartu.props.elevation, baku ? 9 : 0, `${role} ${nama}`);
        }
      }
    } finally {
      globalThis.document = dokumenLama;
    }
  });
});

describe('kerangka lama', () => {
  it('peran dirapikan: tanpa panel pengaturan, tetap menu samping dan bilah biasa walau tersimpan horizontal', () => {
    for (const role of DIRAPIKAN) {
      const pohon = render(m.tata.default, role, {}, TERBENTANG);
      assert.equal(cariNama(pohon, 'Customizer'), null, role);
      assert.ok(cariNama(pohon, 'Sidebar') && cariNama(pohon, 'Header'), role);
      assert.equal(cariNama(pohon, 'HeaderMendatar'), null, role);
      assert.equal(cariNama(pohon, 'Container').props.sx.maxWidth, 'lg', role);
    }
  });

  it('peran lain: panel pengaturan dan preferensinya tetap', () => {
    const pohon = render(m.tata.default, 'admin mitra industri', {}, TERBENTANG);
    assert.ok(cariNama(pohon, 'Customizer'));
    assert.ok(cariNama(pohon, 'HeaderMendatar'));
    assert.equal(cariNama(pohon, 'Sidebar'), null);
  });
});

describe('foto profil', () => {
  it('peran dirapikan: inisial nama di bilah atas, menu profil, dan menu samping', () => {
    for (const role of DIRAPIKAN) {
      const daftar = [...avatar(render(m.menuProfil.default, role)), ...avatar(render(m.profil.Profile, role))];
      assert.equal(daftar.length, 3, role);
      for (const el of daftar) {
        assert.equal(el.props.src, undefined, role);
        assert.equal(el.props.children, 'BS', role);
      }
    }
  });

  it('peran lain: foto tidak berubah', () => {
    const daftar = [...avatar(render(m.menuProfil.default, 'pegawai')), ...avatar(render(m.profil.Profile, 'pegawai'))];
    assert.equal(daftar.length, 3);
    for (const el of daftar) assert.equal(el.props.src, 'foto-contoh.jpg');
  });
});
