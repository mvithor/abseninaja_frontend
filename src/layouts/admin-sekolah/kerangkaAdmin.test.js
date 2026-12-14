// Menu sidebar admin: semua tujuan lama tetap ada, gerbang fitur sama dengan SidebarItems, dan sidebar merender tautannya.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { adalahMenuPerizinan, kelompokkanMenu, punyaRute } from './kelompokMenu.js';
import { susunMenuPortal } from '../full/vertical/sidebar/menuSekolah.js';
import { pintasanCari } from './pintasan.js';

const daun = (menu) => menu.flatMap((item) => {
  if (item.subheader) return [];
  return item.children ? daun(item.children) : [[item.title, item.href]];
});
const semuaHref = (menu) => daun(menu).map(([, href]) => href).sort();
const dariGrup = (grup) => grup.flatMap((g) => g.items);

let menuAsli;
let mod;
before(async () => {
  mod = await muatModulUji({
    data: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
    lama: 'src/layouts/full/vertical/sidebar/SidebarItems.jsx',
    baru: 'src/layouts/admin-sekolah/useMenuAdmin.js',
  }, {
    tiruan: {
      '^react-router$': 'export const useLocation = () => globalThis.__uji.location;',
      '(^|/)DaftarMenuSidebar$': 'export default function DaftarMenuSidebar() { return null; }',
      'useAksesLad$': 'export default () => ({ boleh: false });',
      'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: globalThis.__uji.waMati });',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
    },
  });
  menuAsli = mod.data.default;
});

describe('pengelompokan menu (hal 6)', () => {
  const lengkap = () => susunMenuPortal('admin-sekolah', menuAsli, {
    fiturEnabledMap: { jurusan_kompetensi: true }, whatsappNonaktif: false, fiturAktif: ['presensi_pegawai'],
  });

  it('semua item menu lama tetap ada, tepat satu kali, pada setiap keadaan gerbang', () => {
    for (const opsi of [
      { fiturEnabledMap: { jurusan_kompetensi: true }, fiturAktif: ['presensi_pegawai'] },
      { fiturEnabledMap: {}, fiturAktif: [] },
      { whatsappNonaktif: true, fiturAktif: null },
    ]) {
      const menu = susunMenuPortal('admin-sekolah', menuAsli, opsi);
      const hasil = dariGrup(kelompokkanMenu(menu));
      assert.deepEqual(daun(hasil).sort(), daun(menu).sort());
      assert.equal(hasil.length, menu.filter((i) => !i.subheader).length);
    }
  });

  it('setiap href di berkas menu asli tercapai saat semua fitur menyala', () => {
    assert.deepEqual(semuaHref(dariGrup(kelompokkanMenu(lengkap()))), semuaHref(menuAsli));
    assert.ok(semuaHref(menuAsli).length > 90);
  });

  it('grup dan urutan sesuai gambar, menu di luar gambar masuk Manajemen, PPDB tetap grup sendiri', () => {
    const grup = kelompokkanMenu(lengkap());
    assert.deepEqual(grup.map((g) => g.label), ['Harian', 'Data sekolah', 'Manajemen', 'Penerimaan Murid Baru']);
    assert.deepEqual(grup[0].items.map((i) => i.title), ['Dashboard', 'Absensi', 'Scan QR-Code', 'Pesan', 'Pengumuman']);
    assert.deepEqual(grup[1].items.map((i) => i.title), ['Identitas Sekolah', 'Murid', 'Murid Tidak di Sekolah', 'Wali Murid', 'Alumni']);
    const manajemen = grup[2].items.map((i) => i.title);
    assert.deepEqual(manajemen.slice(0, 5), ['Manajemen Absensi', 'Manajemen Perizinan', 'Manajemen Pegawai', 'Manajemen Prestasi', 'Manajemen Ekskul']);
    for (const judul of ['Manajemen Kelas', 'Manajemen Jurusan', 'Manajemen Mapel', 'Manajemen Jadwal', 'Manajemen Notifikasi']) {
      assert.ok(manajemen.includes(judul), judul);
    }
    assert.equal(grup[2].items.filter(adalahMenuPerizinan).length, 1);
  });

  it('gerbang sama dengan SidebarItems untuk setiap keadaan fitur', () => {
    const catat = [];
    for (const jurusan of [true, false]) {
      for (const waMati of [true, false]) {
        for (const fiturAktif of [['presensi_pegawai'], [], undefined]) {
          globalThis.__uji = {
            state: { user: { role: 'admin sekolah', fiturAktif, bentukPendidikan: 'MTs' }, customizer: {} },
            location: { pathname: '/dashboard/admin-sekolah' },
            waMati,
            dispatch: () => {},
            useQuery: ({ queryKey }) => (queryKey[0] === 'jurusan-fitur-status' ? { data: { enabled: jurusan } } : { data: undefined }),
          };
          const lama = renderDangkal(mod.lama.default).render().props.menuItems;
          let baru;
          renderDangkal(() => { baru = mod.baru.default(); return null; });
          assert.deepEqual(daun(baru), daun(lama), JSON.stringify({ jurusan, waMati, fiturAktif }));
          catat.push(daun(baru).length);
        }
      }
    }
    assert.ok(new Set(catat).size > 1, 'kontrol positif: gerbang benar-benar mengubah menu');
  });
});

describe('sidebar merender tautan (MUI asli)', () => {
  let m;
  before(async () => {
    const AKAR_SRC = fileURLToPath(new URL('../../', import.meta.url));
    const keluar = join(mkdtempSync(join(tmpdir(), 'uji-sidebar-admin-')), 'bundel.cjs');
    await build({
      stdin: {
        contents: `
          import React from 'react';
          import { renderToStaticMarkup } from 'react-dom/server';
          import { MemoryRouter } from 'react-router-dom';
          import { ThemeProvider } from '@mui/material';
          import { DaftarMenuAdmin } from 'src/layouts/admin-sekolah/SidebarAdmin.jsx';
          import MenuItems from 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx';
          import { susunTema } from 'src/theme/susunTema.js';
          import { susunTemaAdmin } from 'src/theme/admin/susunTemaAdmin.js';
          const tema = susunTemaAdmin(susunTema({ mode: 'light', namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' }));
          export const menu = MenuItems;
          export const gambar = (prop) => renderToStaticMarkup(
            <ThemeProvider theme={tema}><MemoryRouter>
              <DaftarMenuAdmin menuItems={MenuItems} hitungan={0} onPilih={() => {}} onBukaCiut={() => {}} {...prop} />
            </MemoryRouter></ThemeProvider>,
          );
        `,
        resolveDir: AKAR_SRC,
        loader: 'jsx',
      },
      outfile: keluar,
      bundle: true,
      format: 'cjs',
      platform: 'node',
      jsx: 'automatic',
      logLevel: 'silent',
      alias: { src: AKAR_SRC.replace(/\/$/, '') },
      define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{"DEV":false}' },
      loader: { '.png': 'empty', '.svg': 'empty', '.css': 'empty' },
    });
    m = createRequire(import.meta.url)(keluar);
  });

  const semuaBerute = (menu) => menu.flatMap((item) => {
    if (item.children) return semuaBerute(item.children);
    return punyaRute(item) ? [item.href] : [];
  });

  it('setiap tujuan lama menjadi tautan saat rutenya aktif (submenu bertingkat ikut terbuka)', () => {
    for (const href of new Set(semuaBerute(m.menu))) {
      const html = m.gambar({ jalur: href });
      // Router menuliskan '/#' (menu lama yang belum jadi) sebagai '/', sama dengan NavLink di sidebar lama.
      assert.ok(html.includes(`href="${href === '/#' ? '/' : href}"`), href);
    }
  });

  it('item aktif, hitungan berupa teks, dan sidebar ciut tetap bernama', () => {
    const html = m.gambar({ jalur: '/dashboard/admin-sekolah', hitungan: 5 });
    assert.match(html, /aria-current="page"[^>]*href="\/dashboard\/admin-sekolah"|href="\/dashboard\/admin-sekolah"[^>]*aria-current="page"/);
    assert.match(html, /aria-label="5 menunggu"[^>]*>5</);
    assert.doesNotMatch(html, /MuiBadge|MuiChip/);
    const ciut = m.gambar({ jalur: '/dashboard/admin-sekolah', hitungan: 5, ciut: true });
    assert.match(ciut, /aria-label="Manajemen Perizinan, 5 menunggu"/);
    assert.match(ciut, /aria-label="Dashboard"/);
    assert.doesNotMatch(ciut, />Data sekolah</);
  });
});

describe('pintasan "/"', () => {
  const tekan = (lebih) => ({ key: '/', target: { tagName: 'BODY', closest: () => null }, ...lebih });
  it('memfokuskan cari, kecuali saat mengetik, memakai pengubah, atau di dalam lapisan', () => {
    assert.equal(pintasanCari(tekan()), true);
    assert.equal(pintasanCari(tekan({ key: 'a' })), false);
    assert.equal(pintasanCari(tekan({ ctrlKey: true })), false);
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) assert.equal(pintasanCari(tekan({ target: { tagName } })), false, tagName);
    assert.equal(pintasanCari(tekan({ target: { tagName: 'DIV', isContentEditable: true } })), false);
    assert.equal(pintasanCari(tekan({ target: { tagName: 'BUTTON', closest: () => ({}) } })), false);
  });
});
