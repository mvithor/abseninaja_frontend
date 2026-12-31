import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';

const baca = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

const TIRUAN_ROUTER = {
  '^react-router-dom$': `
    export const NavLink = function NavLink() { return null; };
    export const useLocation = () => globalThis.__uji.location || { pathname: '/', search: '' };
  `,
};

// Teks yang terlihat. `aria-label` (nama aksesibel saat menu diciutkan) bukan teks tampil, jadi dilewati di sini dan
// diperiksa tersendiri.
const kumpulkanTeks = (nilai, hasil = []) => {
  if (typeof nilai === 'string') { hasil.push(nilai); return hasil; }
  if (Array.isArray(nilai)) { nilai.forEach((n) => kumpulkanTeks(n, hasil)); return hasil; }
  if (nilai && typeof nilai === 'object' && nilai.props) {
    Object.entries(nilai.props).filter(([kunci]) => kunci !== 'aria-label').forEach(([, n]) => kumpulkanTeks(n, hasil));
  }
  return hasil;
};

const kumpulkanAriaLabel = (nilai, hasil = []) => {
  if (Array.isArray(nilai)) { nilai.forEach((n) => kumpulkanAriaLabel(n, hasil)); return hasil; }
  if (nilai && typeof nilai === 'object' && nilai.props) {
    if (typeof nilai.props['aria-label'] === 'string') hasil.push(nilai.props['aria-label']);
    Object.values(nilai.props).forEach((n) => kumpulkanAriaLabel(n, hasil));
  }
  return hasil;
};

test('NavItem dan NavCollapse tidak lagi memakai react-i18next (peringatan instance i18next hilang)', () => {
  for (const berkas of ['./NavItem/index.jsx', './NavCollapse/index.jsx']) {
    const isi = baca(berkas);
    assert.doesNotMatch(isi, /useTranslation/, berkas);
    assert.doesNotMatch(isi, /react-i18next/, berkas);
    assert.doesNotMatch(isi, /\bt\(`/, berkas);
  }
});

test('judul menu NavItem tampil persis seperti judul pada data menu, dan kosong saat menu diciutkan', async () => {
  const { navItem } = await muatModulUji({ navItem: 'src/layouts/full/vertical/sidebar/NavItem/index.jsx' }, { tiruan: TIRUAN_ROUTER });
  globalThis.__uji = { state: { customizer: { borderRadius: 7 } } };
  const Icon = () => null;
  const judul = 'Manajemen Notifikasi';
  const item = { id: 'm1', title: judul, icon: Icon, href: '/dashboard/admin-sekolah/notifikasi' };

  const terbuka = renderDangkal(navItem.default, { item, level: 1, pathDirect: '/', hideMenu: false }).render();
  assert.ok(kumpulkanTeks(terbuka).includes(judul));

  const diciutkan = renderDangkal(navItem.default, { item, level: 1, pathDirect: '/', hideMenu: true }).render();
  assert.ok(!kumpulkanTeks(diciutkan).includes(judul));
  // nama aksesibel tetap ada saat teks disembunyikan, dan tidak dobel saat teks tampil
  assert.deepEqual(kumpulkanAriaLabel(diciutkan), [judul]);
  assert.deepEqual(kumpulkanAriaLabel(terbuka), []);
});

test('judul menu NavCollapse tampil persis seperti judul pada data menu, dan kosong saat menu diciutkan', async () => {
  const { navCollapse } = await muatModulUji({ navCollapse: 'src/layouts/full/vertical/sidebar/NavCollapse/index.jsx' }, { tiruan: TIRUAN_ROUTER });
  globalThis.__uji = { state: { customizer: { borderRadius: 7 } }, location: { pathname: '/dashboard/admin-sekolah' } };
  const Icon = () => null;
  const judul = 'Data Murid';
  const menu = { id: 'g1', title: judul, icon: Icon, href: '/dashboard/admin-sekolah/murid', children: [] };

  const pohon = renderDangkal(navCollapse.default, {
    menu, level: 1, pathWithoutLastPart: '/', pathDirect: '/', hideMenu: false,
  }).render();
  assert.ok(kumpulkanTeks(pohon).includes(judul));

  const diciutkan = renderDangkal(navCollapse.default, {
    menu, level: 1, pathWithoutLastPart: '/', pathDirect: '/', hideMenu: true,
  }).render();
  assert.ok(!kumpulkanTeks(diciutkan).includes(judul));
  assert.deepEqual(kumpulkanAriaLabel(diciutkan), [judul]);
  assert.deepEqual(kumpulkanAriaLabel(pohon), []);
});
