// Menu dan rute Arsip pada portal guru.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../../utils/ujiKomponen.js';

const JALUR_ARSIP = '/dashboard/guru-sekolah/arsip';

let m;

before(async () => {
  m = await muatModulUji({
    menu: 'src/layouts/full/vertical/sidebar/SidebarItems.jsx',
    daftar: 'src/layouts/full/vertical/sidebar/DaftarMenuSidebar.jsx',
  }, {
    tiruan: {
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: () => new Promise(() => {}) };',
      '^react-router$': 'export const useLocation = () => ({ pathname: "/dashboard/guru-sekolah" });'
        + 'export const NavLink = () => null;',
      '^\\./NavItem$': 'export default function NavItem() { return null; }',
      '^\\./(NavCollapse|NavGroup/NavGroup)$': 'export default function Tiruan() { return null; }',
      'useAksesLad$': 'export default () => ({ boleh: false });',
      'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
    },
  });
});

function tautanMenu(user) {
  // Tidak ada data kueri sama sekali: sama dengan sekolah tanpa semester aktif atau server tanpa kemampuan `arsip`.
  globalThis.__uji = { state: { user, customizer: {} }, useQuery: () => ({ data: undefined }), dispatch: () => {} };
  // SidebarItems menyusun menu lalu menyerahkannya ke DaftarMenuSidebar; render dangkal kedua membaca item yang digambar.
  const disusun = cariNama(renderDangkal(m.menu.default).render(), 'DaftarMenuSidebar');
  const pohon = renderDangkal(m.daftar.default, disusun.props).render();
  return cariSemua(pohon, (_el, nama) => nama === 'NavItem').map((el) => el.props.item);
}

const guru = { role: 'pegawai', daftarPersona: [{ kode: 'guru_mapel' }] };

describe('menu Arsip guru', () => {
  it('guru portal guru melihat menu Arsip tanpa bergantung pada data semester', () => {
    const item = tautanMenu(guru).find((x) => x.href === JALUR_ARSIP);
    assert.equal(item?.title, 'Arsip');
  });

  it('menu Arsip tidak muncul untuk admin sekolah', () => {
    assert.equal(tautanMenu({ role: 'admin sekolah' }).some((x) => x.href === JALUR_ARSIP), false);
  });

  it('rute arsip berada di bawah pagar portal guru dashboard/guru-sekolah', () => {
    const router = readFileSync(new URL('../../../routes/Router.jsx', import.meta.url), 'utf8');
    const awal = router.indexOf("path: 'dashboard/guru-sekolah'");
    const blok = router.slice(awal, router.indexOf("path: 'dashboard/guru-lad'"));
    assert.match(blok, /requirePortal="guru"/);
    assert.match(blok, /\{ path: 'arsip', element: <ArsipGuru ?\/> \}/);
  });
});
