// Lingkup desain admin: peran dan portal lain memakai jalur lama, halaman admin lain memakai tema isi lama.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { kunciHalaman, pakaiIsiDesain, pakaiKerangkaAdmin } from './rute.js';
import { MEREK, PERMUKAAN, TINTA } from './token.js';

// Berkas tema berakhiran .jsx tanpa JSX (sama dengan tokenKustom.test.js).
registerHooks({
  load(url, konteks, lanjut) {
    if (url.startsWith('file:') && url.endsWith('.jsx')) {
      return { format: 'module', source: readFileSync(new URL(url), 'utf8'), shortCircuit: true };
    }
    return lanjut(url, konteks);
  },
});
const { susunTema } = await import('../susunTema.js');
const { susunTemaAdmin } = await import('./susunTemaAdmin.js');

const dasar = (mode = 'light', namaTema = 'BLUE_THEME') => susunTema({ mode, namaTema, borderRadius: 7, direction: 'ltr' });
const PERAN_LAIN = ['super admin', 'pegawai', 'wali siswa', 'admin kantin', 'admin mitra industri', 'guru mandiri', undefined];

describe('aturan rute', () => {
  it('kerangka hanya untuk akun admin sekolah, di portalnya dan di halaman akun', () => {
    for (const jalur of [
      '/dashboard/admin-sekolah', '/dashboard/admin-sekolah/', '/dashboard/admin-sekolah/siswa/edit/1',
      '/akun', '/akun/ganti-password', '/akun/ganti-password/',
    ]) {
      assert.equal(pakaiKerangkaAdmin(jalur, 'admin sekolah'), true, jalur);
      for (const peran of PERAN_LAIN) assert.equal(pakaiKerangkaAdmin(jalur, peran), false, `${peran} ${jalur}`);
    }
    for (const jalur of [
      '/dashboard/admin-sekolah-lain', '/dashboard/admin-kantin', '/dashboard/super-admin/admin-sekolah', '/dashboard/guru-sekolah',
      '/dashboard/kepala-sekolah', '/akun-guru-mandiri', '/',
    ]) assert.equal(pakaiKerangkaAdmin(jalur, 'admin sekolah'), false, jalur);
  });

  it('setiap rute berkerangka yang boleh dibuka admin sekolah memakai kerangka admin', () => {
    const router = readFileSync(new URL('../../routes/Router.jsx', import.meta.url), 'utf8');
    const blok = router.slice(router.indexOf('element: <FullLayout/>'));
    // Anak langsung FullLayout: `path` diikuti pagarnya pada baris berikutnya, dengan indentasi yang sama.
    const anak = [...blok.matchAll(/^ {16}path: '([^']+)',\n {16}element: <ProtectedRoute([^\n]*)\/>/gm)];
    assert.ok(anak.length > 10, 'kontrol positif: rute terbaca');
    const boleh = anak.filter(([, , pagar]) => !pagar.includes('allowedRoles') || pagar.includes("'admin sekolah'"));
    assert.deepEqual(boleh.map(([, jalur]) => jalur), ['akun', 'dashboard/admin-sekolah']);
    for (const [, jalur] of boleh) assert.equal(pakaiKerangkaAdmin(`/${jalur}`, 'admin sekolah'), true, jalur);
  });

  it('isi berdesain hanya di halaman dasbor, Pengumuman, Sesi Mengajar, guru piket, Beban mengajar, Data Sekolah, dan Izin Pegawai, persis', () => {
    assert.equal(pakaiIsiDesain('/dashboard/admin-sekolah/guru-piket'), true);
    assert.equal(pakaiIsiDesain('/dashboard/admin-sekolah/guru-pengganti'), true);
    assert.equal(pakaiIsiDesain('/dashboard/admin-sekolah/beban-mengajar'), true);
    assert.equal(pakaiIsiDesain('/dashboard/admin-sekolah'), true);
    assert.equal(pakaiIsiDesain('/dashboard/admin-sekolah/'), true);
    assert.equal(pakaiIsiDesain('/dashboard/admin-sekolah/pengumuman'), true);
    assert.equal(pakaiIsiDesain('/dashboard/admin-sekolah/sesi'), true);
    for (const layar of ['kelas', 'tingkat', 'jurusan', 'wali-kelas', 'perizinan-pegawai', 'kantin', 'kantin/dompet', 'kantin/transaksi', 'kantin/pencairan']) {
      assert.equal(pakaiIsiDesain(`/dashboard/admin-sekolah/${layar}`), true, layar);
    }
    // Formulir dan rincian di bawah halaman itu belum berdesain.
    for (const jalur of ['kelas/detail/a', 'kelas/tambah-kelas', 'jurusan/tambah-jurusan', 'perizinan-pegawai/edit/1', 'wali-kelas/edit/1']) {
      assert.equal(pakaiIsiDesain(`/dashboard/admin-sekolah/${jalur}`), false, jalur);
    }
    for (const jalur of ['/dashboard/admin-sekolah/pengumuman/lain', '/dashboard/admin-sekolah/sesi/lain', '/dashboard/admin-sekolah/siswa', '/dashboard/admin-sekolah/absensi', '/dashboard/kepala-sekolah']) {
      assert.equal(pakaiIsiDesain(jalur), false, jalur);
    }
  });

  it('daftar Kalender dan Waktu berdesain, formulirnya belum', () => {
    for (const ruas of ['hari', 'kategori-waktu', 'tahun-ajaran', 'semester-ajaran']) {
      assert.equal(pakaiIsiDesain(`/dashboard/admin-sekolah/${ruas}`), true, ruas);
      assert.equal(pakaiIsiDesain(`/dashboard/admin-sekolah/${ruas}/edit/a1`), false, ruas);
    }
    for (const jalur of ['hari/tambah-hari', 'kategori-waktu/tambah-kategori', 'tahun-ajaran/tambah', 'semester-ajaran/tambah']) {
      assert.equal(pakaiIsiDesain(`/dashboard/admin-sekolah/${jalur}`), false, jalur);
    }
  });

  it('lima daftar Penyusunan Jadwal berdesain, halaman anaknya belum', () => {
    for (const ruas of ['mata-pelajaran', 'guru-mapel', 'waktu', 'jadwal-mapel', 'agenda-akademik']) {
      assert.equal(pakaiIsiDesain(`/dashboard/admin-sekolah/${ruas}`), true, ruas);
      assert.equal(pakaiIsiDesain(`/dashboard/admin-sekolah/${ruas}/edit/a1`), false, ruas);
    }
  });

  it('kunci halaman hanya berbeda per rekaman pada rute edit dan detail', () => {
    assert.notEqual(kunciHalaman('/dashboard/admin-sekolah/siswa/edit/a'), kunciHalaman('/dashboard/admin-sekolah/siswa/edit/b'));
    assert.notEqual(kunciHalaman('/dashboard/admin-sekolah/kelas/detail/a'), kunciHalaman('/dashboard/admin-sekolah/kelas/detail/b'));
    assert.equal(kunciHalaman('/dashboard/admin-sekolah/siswa'), '');
    assert.equal(kunciHalaman('/dashboard/admin-sekolah'), '');
  });

  // React Router tidak membedakan huruf besar, jadi alamat yang diketik berhuruf besar tetap membuka halamannya.
  it('huruf besar pada alamat diperlakukan sama dengan huruf kecil, seperti React Router', () => {
    for (const jalur of ['/dashboard/admin-sekolah/Sesi', '/Dashboard/Admin-Sekolah/PENGUMUMAN/', '/DASHBOARD/ADMIN-SEKOLAH']) {
      assert.equal(pakaiKerangkaAdmin(jalur, 'admin sekolah'), true, jalur);
      assert.equal(pakaiIsiDesain(jalur), true, jalur);
    }
    assert.equal(pakaiKerangkaAdmin('/Akun/Ganti-Password', 'admin sekolah'), true);
    assert.equal(pakaiKerangkaAdmin('/dashboard/Admin-Kantin', 'admin sekolah'), false);
  });

  it('kunci halaman: huruf bagian tetap diabaikan, huruf pada id dipertahankan', () => {
    assert.notEqual(kunciHalaman('/dashboard/admin-sekolah/siswa/edit/aB'), kunciHalaman('/dashboard/admin-sekolah/siswa/edit/Ab'));
    assert.equal(kunciHalaman('/dashboard/admin-sekolah/Siswa/Edit/aB/'), '/dashboard/admin-sekolah/siswa/edit/aB');
    assert.equal(kunciHalaman('/dashboard/admin-sekolah/kelas/DETAIL/Xy'), '/dashboard/admin-sekolah/kelas/detail/Xy');
  });
});

describe('susunTemaAdmin', () => {
  it('mode terang memakai token, huruf, dan radius desain', () => {
    const tema = susunTemaAdmin(dasar('light', 'GREEN_THEME'));
    assert.equal(tema.palette.primary.main, MEREK[500]);
    assert.equal(tema.palette.text.primary, TINTA[900]);
    assert.equal(tema.palette.background.default, PERMUKAAN.kertas);
    assert.equal(tema.palette.divider, PERMUKAAN.garis);
    assert.equal(tema.shape.borderRadius, 12);
    assert.match(tema.typography.body1.fontFamily, /Open Sans/);
    assert.match(tema.typography.h2.fontFamily, /Poppins/);
    assert.equal(tema.typography.h2.fontWeight, 600);
    assert.equal(tema.typography.button.textTransform, 'none');
    assert.equal(tema.components.MuiCard.styleOverrides.root.boxShadow, 'none');
    assert.equal(tema.components.MuiTablePagination.defaultProps.labelRowsPerPage, dasar().components.MuiTablePagination.defaultProps.labelRowsPerPage);
  });

  it('tema dasar tidak berubah: peran lain tetap memakai warna dan huruf lama', () => {
    const luar = dasar();
    const sebelum = JSON.stringify(luar);
    susunTemaAdmin(luar);
    assert.equal(JSON.stringify(luar), sebelum);
    assert.equal(luar.typography.body1.fontFamily, 'sans-serif');
    assert.equal(luar.shape.borderRadius, 7);
    assert.equal(luar.admin, undefined);
    // Tema yang dirakit sesudahnya juga bersih (tidak ada objek bersama yang termutasi).
    assert.equal(dasar().palette.background.default, '#f0f0f0');
    assert.equal(dasar().typography.fontFamily, 'sans-serif');
  });

  it('kurangi gerak mematikan transisi', () => {
    const tema = susunTemaAdmin(dasar(), { kurangiGerak: true });
    assert.equal(tema.transitions.create(['opacity']), 'none');
    assert.equal(tema.components.MuiButtonBase.defaultProps.disableRipple, true);
  });
});

const kosong = (nama) => `export default function ${nama}() { return null; }`;

describe('FullLayout: peran lain memakai jalur lama', () => {
  let FullLayout;
  before(async () => {
    const mod = await muatModulUji({ tata: 'src/layouts/full/FullLayout.jsx' }, {
      tiruan: {
        'vertical/header/Header$': kosong('HeaderLama'),
        'horizontal/header/Header$': kosong('HeaderMendatar'),
        'vertical/sidebar/Sidebar$': kosong('SidebarLama'),
        'customizer/Customizer$': kosong('Customizer'),
        'navbar/Navbar$': kosong('Navbar'),
        'useKonteks$': 'export default () => {};',
        'usePemantauPortal$': 'export default () => {};',
        'useGenerasiSesi$': 'export default () => 0;',
        'PenyediaPemilih$': kosong('PenyediaPemilih'),
        'KerangkaAdmin$': kosong('KerangkaAdmin'),
        'KerangkaKantin$': kosong('KerangkaKantin'),
      },
    });
    FullLayout = mod.tata.default;
  });

  const pohon = (peran, pathname) => {
    globalThis.__uji = { state: { user: { role: peran }, customizer: { activeMode: 'light' } }, location: { pathname } };
    return renderDangkal(FullLayout).render();
  };

  it('admin sekolah di portal dan halaman akunnya memakai KerangkaAdmin, dengan halaman yang sama', () => {
    for (const jalur of ['/dashboard/admin-sekolah/siswa', '/akun/ganti-password']) {
      const hasil = pohon('admin sekolah', jalur);
      assert.equal(cariSemua(hasil, (_e, n) => n === 'KerangkaAdmin').length, 1, jalur);
      for (const lama of ['SidebarLama', 'HeaderLama', 'HeaderMendatar', 'Customizer', 'Navbar']) {
        assert.equal(cariNama(hasil, lama), null, `${lama} ${jalur}`);
      }
      assert.ok(cariNama(hasil.props.halaman, 'PenyediaPemilih'), jalur);
    }
  });

  it('admin kantin di portalnya memakai KerangkaKantin', () => {
    const hasil = pohon('admin kantin', '/dashboard/admin-kantin');
    assert.equal(cariSemua(hasil, (_e, n) => n === 'KerangkaKantin').length, 1);
    assert.equal(cariNama(hasil, 'SidebarLama'), null);
    assert.equal(cariNama(hasil, 'HeaderLama'), null);
  });

  it('peran dan rute lain: sidebar dan header lama, tanpa KerangkaAdmin', () => {
    const kasus = [
      ['super admin', '/dashboard/super-admin'], ['pegawai', '/dashboard/guru-sekolah'], ['pegawai', '/dashboard/kepala-sekolah'],
      ['admin mitra industri', '/dashboard/admin-mitra-industri'],
      ['guru mandiri', '/dashboard/guru-lad'], ['pegawai', '/dashboard/admin-sekolah'],
      // Halaman akun peran lain tidak berubah.
      ...PERAN_LAIN.map((peran) => [peran, '/akun/ganti-password']),
    ];
    for (const [peran, jalur] of kasus) {
      const hasil = pohon(peran, jalur);
      assert.equal(cariNama(hasil, 'KerangkaAdmin'), null, `${peran} ${jalur}`);
      assert.ok(cariNama(hasil, 'SidebarLama'), `${peran} ${jalur}`);
      assert.ok(cariNama(hasil, 'HeaderLama'), `${peran} ${jalur}`);
      assert.equal(cariSemua(hasil, (_e, n) => n === 'ThemeProvider').length, 0, 'jalur lama tanpa tema tambahan');
    }
  });
});

describe('KerangkaAdmin: tema isi menurut rute', () => {
  let Kerangka;
  before(async () => {
    const mod = await muatModulUji({ kerangka: 'src/layouts/admin-sekolah/KerangkaAdmin.jsx' }, {
      tiruan: {
        'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = () => ({ tandaAdmin: true, admin: { warna: {} } });',
        'SidebarAdmin\\.jsx$': kosong('SidebarAdmin'),
        'BilahAtasAdmin\\.jsx$': kosong('BilahAtasAdmin'),
        'useMenuAdmin\\.js$': 'export default () => [];',
        'useGenerasiSesi$': 'export default () => 0;',
        '^react-helmet$': 'export function Helmet() { return null; }',
        'theme/susunTema\\.js$': 'export const susunTema = (opsi) => ({ palette: { mode: opsi.mode, background: {} } });',
        '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => ({ direction: 'ltr', palette: { mode: globalThis.__uji.modeTema || 'light', background: { default: '#fff' } } }); module.exports = m;",
      },
    });
    Kerangka = mod.kerangka.default;
  });

  const temaPada = (pathname) => {
    globalThis.__uji = { state: { customizer: { activeMode: 'light', isLayout: 'boxed' } }, location: { pathname } };
    const pohon = renderDangkal(Kerangka, { halaman: 'isi' }).render();
    const penyedia = cariSemua(pohon, (_e, n) => n === 'ThemeProvider');
    assert.equal(penyedia.length, 4, 'sidebar, bilah atas, isi, jejak halaman');
    return penyedia.map((el) => Boolean(el.props.theme.tandaAdmin));
  };

  it('dasbor: kerangka dan isi bertema admin', () => {
    assert.deepEqual(temaPada('/dashboard/admin-sekolah'), [true, true, true, true]);
  });

  it('halaman admin lain: isi memakai tema luar; kerangka dan jejak halaman bertema admin', () => {
    assert.deepEqual(temaPada('/dashboard/admin-sekolah/siswa'), [true, true, false, true]);
  });

  it('halaman akun dengan preferensi gelap: isi memakai tema luar versi terang', () => {
    const customizer = { activeMode: 'dark', activeTheme: 'BLUE_THEME', borderRadius: 7, isLanguage: 'en', isLayout: 'boxed' };
    globalThis.__uji = { state: { customizer }, location: { pathname: '/akun/ganti-password' }, modeTema: 'dark' };
    const penyedia = cariSemua(renderDangkal(Kerangka, { halaman: 'isi' }).render(), (_e, n) => n === 'ThemeProvider');
    const isi = penyedia.find((el) => cariNama(el.props.children, 'Container'));
    assert.equal(isi.props.theme.palette.mode, 'light');
    assert.equal(isi.props.theme.tandaAdmin, undefined, 'gaya formulir tidak diubah');
  });

  it('preferensi gelap: portal tetap terang, preferensi tidak ditimpa, dan tanpa tombol pengaturan', () => {
    const customizer = { activeMode: 'dark', activeTheme: 'BLUE_THEME', borderRadius: 7, isLanguage: 'en', isLayout: 'boxed' };
    const dikirim = [];
    globalThis.__uji = {
      state: { customizer }, location: { pathname: '/dashboard/admin-sekolah' }, dispatch: (a) => dikirim.push(a), modeTema: 'dark',
    };
    const pohon = renderDangkal(Kerangka, { halaman: 'isi' }).render();
    assert.equal(cariSemua(pohon, (_el, n) => n === 'CssBaseline').length, 1, 'gaya global ikut terang');
    assert.equal(cariSemua(pohon, (_el, n) => n === 'Customizer').length, 0);
    assert.doesNotMatch(pohon.props.className, /darkbg/);
    assert.equal(customizer.activeMode, 'dark');
    assert.deepEqual(dikirim, []);
  });
});
