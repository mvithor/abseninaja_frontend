// Menu sidebar admin: semua tujuan lama tetap ada, gerbang fitur sama dengan SidebarItems, dan sidebar merender tautannya.
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { kelompokkanMenu, punyaRute } from './kelompokMenu.js';
import { susunMenuPortal } from '../full/vertical/sidebar/menuSekolah.js';
import { pintasanCari } from './pintasan.js';

const daun = (menu) => menu.flatMap((item) => {
  if (item.subheader) return [];
  return item.children ? daun(item.children) : [[item.title, item.href]];
});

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
      'useStatusWhatsapp$': 'export default (opsi) => { globalThis.__uji.opsiWa?.push(opsi); return { fiturNonaktif: globalThis.__uji.waMati }; };',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
    },
  });
  menuAsli = mod.data.default;
});

describe('grup sidebar dan gerbang fitur', () => {
  it('Dashboard tanpa label, lalu Harian, Data sekolah, Akademik, Layanan', () => {
    const menu = susunMenuPortal('admin-sekolah', menuAsli, { fiturEnabledMap: { jurusan_kompetensi: true }, fiturAktif: ['presensi_pegawai', 'kantin'] });
    const grup = kelompokkanMenu(menu);
    assert.deepEqual(grup.map((g) => [g.label, g.items.map((i) => i.title)]), [
      [null, ['Dashboard']],
      ['Harian', ['Absensi', 'Sesi Mengajar', 'Scan QR-Code', 'Perizinan', 'Pengumuman']],
      ['Data sekolah', ['Murid', 'Guru dan pegawai', 'Kelas dan jurusan']],
      ['Akademik', ['Pembelajaran', 'Ekstrakurikuler', 'Prestasi', 'Kalender akademik']],
      ['Layanan', ['Keuangan', 'Penerimaan murid baru', 'Laporan', 'Pengaturan']],
    ]);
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

const token = (exp) => `x.${btoa(JSON.stringify({ exp })).replace(/=+$/, '')}.y`;
const judulSemua = (menu) => menu.flatMap((i) => [i.title, ...judulSemua(i.children ?? [])]).filter(Boolean);

describe('useMenuAdmin: kueri gerbang dan keadaan yang belum pasti', () => {
  const pakai = ({ exp = 4_000_000_000, user = {}, jurusan } = {}) => {
    const kueri = [];
    const opsiWa = [];
    globalThis.__uji = {
      state: { user: { role: 'admin sekolah', accessToken: token(exp), ...user } },
      opsiWa,
      useQuery: (o) => {
        kueri.push(o);
        return { data: jurusan };
      },
    };
    let menu;
    renderDangkal(() => { menu = mod.baru.default(); return null; });
    return { judul: judulSemua(menu), kueri: kueri.map((o) => [o.queryKey[0], o.enabled]), opsiWa };
  };

  it('sesi sah: kueri jurusan dan WhatsApp aktif; token kedaluwarsa: keduanya tidak jalan', () => {
    for (const [exp, aktif] of [[4_000_000_000, true], [1, false]]) {
      const { kueri, opsiWa } = pakai({ exp });
      // Daftar unit kantin hanya diminta saat sakelar kantin dinyatakan mati.
      assert.deepEqual(kueri, [['jurusan-fitur-status', aktif], ['admin-sekolah-kantin-unit', false]]);
      assert.deepEqual(opsiWa, [{ enabled: aktif }]);
    }
  });

  it('pengaturan presensi pegawai tampil walau sakelar mati atau belum diketahui', () => {
    for (const user of [{ fiturAktif: [], fiturAktifDiketahui: true }, { fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: false }, {}]) {
      assert.ok(pakai({ user }).judul.includes('Presensi pegawai'), JSON.stringify(user));
    }
  });

  it('status jurusan belum termuat atau gagal: induk bernama "Kelas" tanpa Jurusan', () => {
    const belum = pakai().judul;
    assert.ok(belum.includes('Kelas') && !belum.includes('Jurusan') && !belum.includes('Kelas dan jurusan'));
    const nyala = pakai({ jurusan: { enabled: true } }).judul;
    assert.ok(nyala.includes('Jurusan') && nyala.includes('Kelas dan jurusan'));
  });

});

describe('pencarian header lama (halaman akun)', () => {
  let Cari;
  before(async () => {
    const hasil = await muatModulUji({ cari: 'src/layouts/full/vertical/header/SearchAdminSekolah.jsx' }, {
      tiruan: {
        '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => ({ palette: { mode: 'light', text: {}, background: {}, action: {}, grey: [] } }); module.exports = m;",
      },
    });
    Cari = hasil.cari.default;
  });

  const buka = ({ jurusan, wa } = {}) => {
    globalThis.__uji = {
      state: { user: { role: 'admin sekolah' } },
      queryClient: { getQueryData: () => jurusan, getQueryState: () => wa },
      useQuery: () => assert.fail('header tidak boleh meminta data sendiri'),
    };
    const layar = renderDangkal(Cari);
    const hasil = () => cariSemua(layar.render(), (_el, n) => n === 'ListItemButton').map((el) => el.props.to);
    // Satu-satunya elemen ber-onChange: kolom cari di dalam dialog.
    const ketik = (kata) => cariSemua(layar.render(), (el) => Boolean(el.props.onChange))[0].props.onChange({ target: { value: kata } });
    return { hasil, ketik };
  };

  it('memuat halaman tingkat ketiga, tanpa induk, menu tak berhalaman, atau tautan ganda', () => {
    const { hasil, ketik } = buka({ jurusan: { enabled: true }, wa: { status: 'success', data: { aktif: true, data: [] } } });
    const semua = hasil();
    for (const ekor of ['pengaturan-jam', 'ppdb-period', 'user-admin', 'notifikasi-template', 'jurusan']) {
      assert.ok(semua.includes(`/dashboard/admin-sekolah/${ekor}`), ekor);
    }
    // Sakelar menu WhatsApp mati (29 Des): tidak ditemukan walau layanannya aktif.
    assert.ok(!semua.includes('/dashboard/admin-sekolah/whatsapp'));
    assert.ok(semua.every((href) => href.startsWith('/dashboard/admin-sekolah') && !href.includes('#')));
    assert.equal(new Set(semua).size, semua.length);
    ketik('jam sekolah');
    assert.deepEqual(hasil(), ['/dashboard/admin-sekolah/pengaturan-jam']);
  });

  it('gerbang mengikuti status yang sudah diambil: jurusan belum diketahui dan WhatsApp mati tersembunyi', () => {
    const semua = buka({ wa: { status: 'success', data: { aktif: false, data: [] } } }).hasil();
    assert.ok(!semua.includes('/dashboard/admin-sekolah/jurusan'));
    assert.ok(!semua.includes('/dashboard/admin-sekolah/whatsapp'));
    assert.ok(semua.includes('/dashboard/admin-sekolah/notifikasi-template'));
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
          import { DaftarMenuAdmin } from 'src/layouts/admin-sekolah/MenuAdmin.jsx';
          import MenuItems from 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx';
          import { susunTema } from 'src/theme/susunTema.js';
          import { susunTemaAdmin } from 'src/theme/admin/susunTemaAdmin.js';
          const tema = susunTemaAdmin(susunTema({ mode: 'light', namaTema: 'BLUE_THEME', borderRadius: 7, direction: 'ltr' }));
          export const menu = MenuItems;
          export const gambar = (prop) => renderToStaticMarkup(
            <ThemeProvider theme={tema}><MemoryRouter>
              <DaftarMenuAdmin menuItems={MenuItems} onPilih={() => {}} {...prop} />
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

  // Menu seperti yang diterima sidebar: tanpa halaman sudah tersaring.
  const menu = () => susunMenuPortal('admin-sekolah', m.menu, { fiturEnabledMap: { jurusan_kompetensi: true }, fiturAktif: ['presensi_pegawai', 'kantin'] });
  const tautan = (html, href) => html.match(new RegExp(`<a [^>]*href="${href}"[^>]*>`))?.[0] ?? '';

  it('setiap halaman menjadi tautan aktif dengan semua induknya terbuka', () => {
    for (const href of semuaBerute(menu())) {
      const html = m.gambar({ menuItems: menu(), jalur: href });
      assert.match(tautan(html, href), /aria-current="page"/, href);
      // Daftar yang memuat halaman aktif tidak boleh tersembunyi: tidak ada `hidden` yang masih terbuka saat tautannya.
      const sebelum = html.slice(0, html.indexOf(tautan(html, href)));
      const tumpukan = [];
      for (const [tag, atribut] of [...sebelum.matchAll(/<\/?ul([^>]*)>/g)].map((c) => [c[0], c[1]])) {
        if (tag.startsWith('</')) tumpukan.pop();
        else tumpukan.push(/\shidden=""/.test(atribut));
      }
      assert.ok(!tumpukan.includes(true), href);
    }
  });

  it('subhalaman menyorot menu pemiliknya tanpa mengaku sebagai halaman itu', () => {
    const html = m.gambar({ menuItems: menu(), jalur: '/dashboard/admin-sekolah/siswa/edit/1' });
    assert.match(tautan(html, '/dashboard/admin-sekolah/siswa'), /aria-current="true"/);
  });

  it('hitungan izin naik ke induk yang tertutup dan tampil per halaman saat terbuka', () => {
    const hitungan = { '/dashboard/admin-sekolah/perizinan-siswa': 2, '/dashboard/admin-sekolah/perizinan-pegawai': 3 };
    const tutup = m.gambar({ menuItems: menu(), jalur: '/dashboard/admin-sekolah', hitungan });
    assert.match(tutup, /aria-label="5 menunggu"[^>]*>5</);
    const buka = m.gambar({ menuItems: menu(), jalur: '/dashboard/admin-sekolah/perizinan-siswa', hitungan });
    assert.match(buka, /aria-label="2 menunggu"[^>]*>2</);
    assert.match(buka, /aria-label="3 menunggu"[^>]*>3</);
    assert.doesNotMatch(buka, /aria-label="5 menunggu"/);
    assert.doesNotMatch(buka, /MuiBadge|MuiChip/);
  });

  it('sidebar ciut: hanya tingkat pertama, bernama, tanpa label grup; induk membuka panel', () => {
    const hitungan = { '/dashboard/admin-sekolah/perizinan-siswa': 5 };
    const ciut = m.gambar({ menuItems: menu(), jalur: '/dashboard/admin-sekolah', hitungan, ciut: true });
    assert.match(ciut, /aria-label="Perizinan, 5 menunggu"/);
    assert.match(ciut, /aria-label="Dashboard"/);
    assert.doesNotMatch(ciut, />Data sekolah</);
    assert.doesNotMatch(ciut, /href="\/dashboard\/admin-sekolah\/perizinan-siswa"/);
    assert.equal((ciut.match(/aria-haspopup="true"/g) ?? []).length, 12);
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
