// Portal guru sekolah memakai kerangka admin sekolah: penentuan kerangka, penyaring isi berdesain, susunan menu, dan
// tanpa panggilan admin. Halaman LAD dan Laporan Kalender tetap berisi lama.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import {
  pakaiIsiDesainGuru, pakaiKerangkaAdmin, pakaiKerangkaGuru, pakaiKerangkaKepsek,
} from '../../theme/admin/rute.js';
import { kelompokkanMenu, punyaRute } from '../admin-sekolah/kelompokMenu.js';
import { jejakMenu } from '../admin-sekolah/jejakMenu.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const persona = (...kode) => kode.map((k) => ({ kode: k }));
const akun = (kode = ['guru_mapel'], lain = {}) => ({
  role: 'pegawai', accessToken: token, userId: 7, sekolahId: 's-1', name: 'Sari Anggraini', sekolahNama: 'SMK Contoh',
  daftarPersona: persona(...kode), fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: true, ...lain,
});
const GURU = '/dashboard/guru-sekolah';
const LAD = '/dashboard/guru-lad';
const ARSIP = '/dashboard/guru-arsip';
const PRESENSI = '/dashboard/presensi-pegawai';
const kosong = (nama) => `export default function ${nama}() { return null; }`;
const daun = (menu) => menu.flatMap((i) => {
  if (i.subheader) return [];
  return i.children ? daun(i.children) : [[i.title, i.href]];
});

describe('penentuan kerangka', () => {
  it('semua alamat portal guru, juga berhuruf besar, hanya untuk akun yang boleh', () => {
    for (const jalur of [
      GURU, `${GURU}/`, `${GURU}/perangkat-ajar`, `${GURU}/pengumuman/12`, `${GURU}/laporan-kalender`, `${GURU}/arsip`,
      LAD, `${LAD}/kelas/3`, `${LAD}/profil`, ARSIP, PRESENSI, `${PRESENSI}/riwayat`, '/Dashboard/Guru-Sekolah/Perangkat-Ajar', `${GURU.toUpperCase()}`,
    ]) {
      assert.equal(pakaiKerangkaGuru(jalur, true), true, jalur);
      assert.equal(pakaiKerangkaGuru(jalur, false), false, jalur);
      assert.equal(pakaiKerangkaAdmin(jalur, 'pegawai'), false, jalur);
      // Akun berportal kepala sekolah mendahulukan kerangkanya di rute LAD saja; Presensi dan Unduh tetap kerangka guru.
      assert.equal(pakaiKerangkaKepsek(jalur, true, true), jalur.startsWith(LAD), jalur);
    }
    for (const jalur of [
      `${GURU}-lain`, '/dashboard/guru-bk', '/dashboard/waka-kurikulum', '/dashboard/kepala-sekolah', '/dashboard/admin-sekolah',
      '/akun/ganti-password', '/dashboard/presensi-pegawai-lain', '/',
    ]) {
      assert.equal(pakaiKerangkaGuru(jalur, true), false, jalur);
    }
  });

  it('isi berdesain baru hanya Dashboard, Perangkat Ajar, Arsip, Presensi, Laporan Kalender, dan Pengumuman', () => {
    for (const jalur of [
      GURU, `${GURU}/`, `${GURU}/perangkat-ajar`, `${GURU}/arsip`, ARSIP, '/Dashboard/Guru-Sekolah/PERANGKAT-AJAR/', PRESENSI, `${PRESENSI}/riwayat`, `${PRESENSI}/unduh`,
      `${GURU}/laporan-kalender`, `${GURU}/pengumuman`, `${GURU}/pengumuman/12`, `${GURU}/piket`,
    ]) {
      assert.equal(pakaiIsiDesainGuru(jalur), true, jalur);
    }
    for (const jalur of [
      `${GURU}/laporan-kalender/lain`, `${GURU}/pengumuman/12/lain`, `${GURU}/perangkat-ajar/lain`, `${GURU}/arsip/lain`,
      LAD, `${LAD}/kelas/3`, `${LAD}/profil`, `${PRESENSI}/lain`, '/dashboard/kepala-sekolah', `${ARSIP}/lain`,
    ]) {
      assert.equal(pakaiIsiDesainGuru(jalur), false, jalur);
    }
  });

  describe('FullLayout', () => {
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
          'KerangkaKepsek$': kosong('KerangkaKepsek'),
          'KerangkaGuru$': kosong('KerangkaGuru'),
          'KerangkaBk$': kosong('KerangkaBk'),
        },
      });
      FullLayout = mod.tata.default;
    });
    const pohon = (user, pathname) => {
      globalThis.__uji = { state: { user, customizer: { activeMode: 'light' } }, location: { pathname } };
      return renderDangkal(FullLayout).render();
    };
    const lama = ['SidebarLama', 'HeaderLama', 'Customizer', 'KerangkaAdmin', 'KerangkaKepsek'];

    it('guru di semua halaman menu guru memakai KerangkaGuru tanpa sidebar dan header lama', () => {
      for (const jalur of [GURU, `${GURU}/perangkat-ajar`, `${GURU}/Laporan-Kalender`, `${GURU}/pengumuman`, LAD, `${LAD}/profil`, PRESENSI, `${PRESENSI}/riwayat`, `${PRESENSI}/unduh`]) {
        const hasil = pohon(akun(['guru_mapel', 'guru_lad', 'presensi_pegawai']), jalur);
        assert.equal(cariSemua(hasil, (_e, n) => n === 'KerangkaGuru').length, 1, jalur);
        for (const nama of lama) assert.equal(cariNama(hasil, nama), null, `${nama} ${jalur}`);
      }
    });

    it('akun yang hanya punya Arsip memakai KerangkaGuru di portalnya', () => {
      const hasil = pohon(akun(['guru_arsip']), ARSIP);
      assert.equal(cariSemua(hasil, (_e, n) => n === 'KerangkaGuru').length, 1);
    });

    it('akun tanpa portal guru, kepala sekolah, dan peran lain tetap di kerangka semula', () => {
      const kasus = [
        [akun(['waka_kurikulum']), GURU, 'SidebarLama'],
        [akun(['guru_bk', 'presensi_pegawai']), PRESENSI, 'KerangkaBk'],
        [akun(['guru_lad']), LAD, 'SidebarLama'],
        [akun(['guru_bk']), '/dashboard/guru-bk', 'KerangkaBk'],
        [akun(['guru_mapel']), '/dashboard/waka-kurikulum', 'SidebarLama'],
        [akun(['guru_mapel', 'kepala_sekolah']), '/dashboard/kepala-sekolah', 'KerangkaKepsek'],
        [{ role: 'admin sekolah' }, '/dashboard/admin-sekolah', 'KerangkaAdmin'],
        [{ role: 'guru mandiri', daftarPersona: persona('guru_lad') }, LAD, 'SidebarLama'],
      ];
      for (const [user, jalur, diharap] of kasus) {
        const hasil = pohon(user, jalur);
        assert.equal(cariNama(hasil, 'KerangkaGuru'), null, jalur);
        assert.ok(cariNama(hasil, diharap), `${diharap} ${jalur}`);
      }
    });

    it('halaman ganti sandi akun guru tetap di KerangkaGuru', () => {
      assert.ok(cariNama(pohon(akun(['guru_mapel']), '/akun/ganti-password'), 'KerangkaGuru'));
    });

    it('kepala sekolah yang juga guru: portal kepala sekolah tetap, halaman guru di kerangka guru', () => {
      const user = akun(['kepala_sekolah', 'guru_mapel']);
      assert.ok(cariNama(pohon(user, '/dashboard/kepala-sekolah/sesi'), 'KerangkaKepsek'));
      assert.ok(cariNama(pohon(user, `${GURU}/perangkat-ajar`), 'KerangkaGuru'));
    });
  });
});

describe('susunan menu', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      baru: 'src/layouts/guru-sekolah/useMenuGuru.js',
      lama: 'src/layouts/full/vertical/sidebar/SidebarItems.jsx',
    }, {
      tiruan: {
        '^react-router$': 'export const useLocation = () => globalThis.__uji.location;',
        '(^|/)DaftarMenuSidebar$': 'export default function DaftarMenuSidebar() { return null; }',
        'useAksesLad$': 'export default (opsi) => { globalThis.__uji.opsiLad?.push(opsi); return { boleh: Boolean(globalThis.__uji.lad) }; };',
        'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
        'useStatusPiket$': 'export default (opsi) => { globalThis.__uji.opsiPiket?.push(opsi); return { data: globalThis.__uji.piket }; };',
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      },
    });
  });

  const menu = (user, { lad = false, piket } = {}) => {
    const kueri = [];
    globalThis.__uji = {
      state: { user, customizer: {} }, location: { pathname: GURU }, dispatch: () => {}, lad, opsiLad: [], piket, opsiPiket: [],
      useQuery: (o) => { kueri.push(o); return { data: undefined }; },
    };
    let hasil;
    renderDangkal(() => { hasil = m.baru.default(); return null; });
    return { hasil, kueri, opsiLad: globalThis.__uji.opsiLad, opsiPiket: globalThis.__uji.opsiPiket };
  };
  const grup = (daftar) => kelompokkanMenu(daftar).map((g) => [g.label, g.items.map((i) => i.title)]);

  it('mengikuti rancangan: Arsip tepat sesudah Perangkat Ajar, menu lain guru tetap ada', () => {
    const { hasil, kueri } = menu(akun(['guru_mapel', 'guru_lad', 'presensi_pegawai']));
    assert.deepEqual(grup(hasil), [
      ['Dashboard Guru Sekolah', ['Dashboard', 'Perangkat Ajar', 'Arsip', 'Tugas', 'Penilaian', 'Nilai', 'Laporan Kalender', 'Pengumuman']],
      ['Analitik Pembelajaran', ['Kelas Saya', 'Profil Laporan']],
      ['Presensi Pegawai', ['Presensi', 'Unduh']],
    ]);
    assert.deepEqual(kueri, [], 'menu tidak meminta data apa pun sendiri');
    const href = Object.fromEntries(daun(hasil));
    assert.equal(href.Arsip, `${GURU}/arsip`);
    assert.equal(href['Kelas Saya'], LAD);
    assert.equal(href.Presensi, PRESENSI);
    assert.equal(href.Unduh, `${PRESENSI}/unduh`);
  });

  it('Piket tampil tepat sesudah Dashboard hanya saat server menyatakan sedang piket', () => {
    const user = akun(['guru_mapel', 'presensi_pegawai']);
    const judul = (piket) => daun(menu(user, { piket }).hasil).map(([j]) => j);
    assert.deepEqual(judul({ sedang_piket: true }).slice(0, 3), ['Dashboard', 'Piket', 'Perangkat Ajar']);
    assert.equal(Object.fromEntries(daun(menu(user, { piket: { sedang_piket: true } }).hasil)).Piket, `${GURU}/piket`);
    // Belum dimuat, galat, dan bukan piket: menu lain tetap utuh.
    const biasa = judul(undefined);
    assert.ok(!biasa.includes('Piket'));
    assert.deepEqual(judul({ sedang_piket: false }), biasa);
    assert.deepEqual(judul(null), biasa);
  });

  it('status piket hanya diminta untuk akun berportal guru', () => {
    const terbatas = `x.${btoa(JSON.stringify({ exp: 4_000_000_000, aksesPresensiWeb: 'SAJA' })).replace(/=+$/, '')}.y`;
    assert.deepEqual(menu(akun(['guru_mapel'])).opsiPiket, [{ aktif: true }]);
    assert.deepEqual(menu(akun(['guru_arsip'])).opsiPiket, [{ aktif: false }]);
    assert.deepEqual(menu(akun(['guru_lad'])).opsiPiket, [{ aktif: false }]);
    assert.deepEqual(menu(akun(['guru_mapel'], { accessToken: terbatas })).opsiPiket, [{ aktif: false }]);
  });

  it('gerbang persona sama dengan sidebar lama: akun hanya melihat menu portal yang dipegang', () => {
    const keadaan = [
      [['guru_mapel'], false],
      [['guru_mapel', 'presensi_pegawai'], false],
      [['guru_mapel', 'guru_lad'], false],
      [['guru_mapel'], true],
      [['guru_arsip'], false],
      [['guru_arsip', 'presensi_pegawai'], false],
      [['kepala_sekolah', 'guru_mapel', 'presensi_pegawai'], false],
      [['waka_kurikulum', 'guru_mapel'], false],
    ];
    for (const [kode, lad] of keadaan) {
      const user = akun(kode);
      const { hasil } = menu(user, { lad });
      const baru = daun(hasil);
      const lama = daun(renderDangkal(m.lama.default).render().props.menuItems).filter(([, href]) => punyaRute({ href }));
      assert.deepEqual([...baru].sort(), [...lama].sort(), `${kode.join()} lad=${lad}`);
    }
    assert.deepEqual(grup(menu(akun(['guru_arsip'])).hasil), [['Guru Arsip', ['Arsip']]]);
  });

  it('Arsip dengan presensi: kelompok Presensi Pegawai berisi Presensi dan Unduh', () => {
    assert.deepEqual(grup(menu(akun(['guru_arsip', 'presensi_pegawai'])).hasil), [
      ['Guru Arsip', ['Arsip']], ['Presensi Pegawai', ['Presensi', 'Unduh']],
    ]);
  });

  it('sidebar lama (BK, Waka, kepala jurusan, kepala sekolah): butir presensi hanya Presensi dan Unduh', () => {
    for (const kode of ['guru_bk', 'waka_kurikulum', 'kepala_jurusan', 'kepala_sekolah']) {
      menu(akun([kode, 'presensi_pegawai']));
      const presensi = daun(renderDangkal(m.lama.default).render().props.menuItems).filter(([, href]) => href.startsWith(PRESENSI));
      assert.deepEqual(presensi, [['Presensi', PRESENSI], ['Unduh', `${PRESENSI}/unduh`]], kode);
    }
  });

  it('LAD tidak ikut menu tanpa persona atau izin, dan tidak di-probe pada akun hanya Arsip', () => {
    assert.ok(!daun(menu(akun(['guru_mapel'])).hasil).some(([judul]) => judul === 'Kelas Saya'));
    assert.ok(daun(menu(akun(['guru_mapel']), { lad: true }).hasil).some(([judul]) => judul === 'Kelas Saya'));
    const { opsiLad } = menu(akun(['guru_arsip']));
    assert.deepEqual(opsiLad, [{ aktif: false }]);
  });

  it('LAD tidak di-probe pada sesi presensi terbatas', () => {
    const terbatas = `x.${btoa(JSON.stringify({ exp: 4_000_000_000, aksesPresensiWeb: 'SAJA' })).replace(/=+$/, '')}.y`;
    const { opsiLad } = menu(akun(['guru_mapel'], { accessToken: terbatas }));
    assert.deepEqual(opsiLad, [{ aktif: false }]);
  });

  it('alamat bersarang menyorot butir pemiliknya, dan beranda hanya cocok persis', () => {
    const { hasil } = menu(akun(['guru_mapel', 'guru_lad', 'presensi_pegawai']));
    assert.deepEqual(jejakMenu(hasil, GURU).simpul.map((n) => n.title), ['Dashboard']);
    assert.deepEqual(jejakMenu(hasil, `${GURU}/tak-ada`).simpul, []);
    assert.deepEqual(jejakMenu(hasil, `${GURU}/perangkat-ajar`).simpul.map((n) => n.title), ['Perangkat Ajar']);
    assert.deepEqual(jejakMenu(hasil, `${GURU}/pengumuman/12`).simpul.map((n) => n.title), ['Pengumuman']);
    assert.deepEqual(jejakMenu(hasil, `${LAD}/kelas/3`).simpul.map((n) => n.title), ['Kelas Saya']);
    assert.deepEqual(jejakMenu(hasil, `${LAD}/profil`).simpul.map((n) => n.title), ['Profil Laporan']);
    assert.deepEqual(jejakMenu(hasil, `${PRESENSI}/riwayat`).simpul.map((n) => n.title), ['Presensi']);
    assert.deepEqual(jejakMenu(hasil, `${PRESENSI}/unduh`).simpul.map((n) => n.title), ['Unduh']);
  });
});

describe('kerangka guru', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      guru: 'src/layouts/guru-sekolah/KerangkaGuru.jsx',
      kerangka: 'src/layouts/admin-sekolah/KerangkaAdmin.jsx',
    }, {
      tiruan: {
        'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = (luar) => ({ ...luar, tandaAdmin: true, admin: { warna: { latarHalaman: "kertas" } } });',
        'SidebarAdmin\\.jsx$': kosong('SidebarAdmin'),
        'BilahAtasAdmin\\.jsx$': kosong('BilahAtasAdmin'),
        'useMenuGuru\\.js$': 'export default () => [];',
        'useMenuAdmin\\.js$': 'export default () => { throw new Error("menu admin tidak boleh dipakai"); };',
        'useGenerasiSesi$': 'export default () => 0;',
        '^react-helmet$': 'export function Helmet() { return null; }',
        'theme/susunTema\\.js$': 'export const susunTema = (opsi) => ({ palette: { mode: opsi.mode, background: { default: "putih" } } });',
        '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => ({ direction: 'ltr', palette: { mode: globalThis.__uji.modeTema || 'light', background: { default: 'abu' } } }); module.exports = m;",
      },
    });
  });

  const gambar = (pathname, { mode = 'light', user = akun() } = {}) => {
    const customizer = { activeMode: mode, activeTheme: 'BLUE_THEME', borderRadius: 7, isLanguage: 'en', isLayout: 'boxed' };
    globalThis.__uji = { state: { customizer, user }, location: { pathname }, modeTema: mode };
    const luar = renderDangkal(m.guru.default, { halaman: 'isi' }).render();
    assert.equal(luar.type, m.kerangka.default, 'memakai KerangkaAdmin yang sama, bukan salinan');
    const pohon = renderDangkal(m.kerangka.default, luar.props).render();
    const penyedia = cariSemua(pohon, (_e, n) => n === 'ThemeProvider');
    const isi = penyedia.find((el) => cariNama(el.props.children, 'Container'));
    return { pohon, isi, portal: luar.props.portal, utama: cariSemua(pohon, (el) => el.props.className === 'page-wrapper')[0] };
  };

  it('isi bertema admin dan berlatar kertas hanya di halaman berdesain; lainnya tampil seperti semula', () => {
    for (const [jalur, desain] of [
      [GURU, true], [`${GURU}/perangkat-ajar`, true], [`${GURU}/arsip`, true], [PRESENSI, true], [`${PRESENSI}/riwayat`, true], [`${PRESENSI}/unduh`, true],
      [`${GURU}/laporan-kalender`, true], [`${GURU}/pengumuman`, true], [`${GURU}/pengumuman/12`, true],
      [LAD, false], [`${LAD}/profil`, false],
    ]) {
      const { utama, isi } = gambar(jalur);
      assert.equal(Boolean(isi.props.theme.tandaAdmin), desain, jalur);
      assert.equal(utama.props.style.backgroundColor, desain ? 'kertas' : 'abu', jalur);
    }
  });

  it('akun hanya Arsip: portal sendiri dengan tautan beranda ke portalnya', () => {
    assert.equal(gambar(GURU).portal.akar, GURU);
    const arsip = gambar(ARSIP, { user: akun(['guru_arsip']) });
    assert.equal(arsip.portal.akar, ARSIP);
    assert.equal(Boolean(arsip.isi.props.theme.tandaAdmin), true);
    // Presensi Pegawai tidak membuatnya punya portal guru sekolah.
    assert.equal(gambar(ARSIP, { user: akun(['guru_arsip', 'presensi_pegawai']) }).portal.akar, ARSIP);
    assert.equal(gambar(GURU, { user: akun(['guru_mapel', 'guru_arsip']) }).portal.akar, GURU);
  });

  it('preferensi gelap: portal dan isinya tetap terang, tanpa tombol pengaturan', () => {
    const { pohon, isi } = gambar(`${GURU}/perangkat-ajar`, { mode: 'dark' });
    assert.equal(isi.props.theme.palette.mode, 'light');
    assert.equal(cariSemua(pohon, (_e, n) => n === 'CssBaseline').length, 1);
    assert.equal(cariSemua(pohon, (_e, n) => n === 'Customizer').length, 0);
    // Halaman lama pun mengikuti terang: tema luar tidak gelap.
    assert.equal(gambar(LAD, { mode: 'dark' }).isi.props.theme.palette.mode, 'light');
  });

  it('tanpa jejak halaman di atas judul, termasuk halaman yang belum berdesain', () => {
    for (const jalur of [GURU, `${GURU}/perangkat-ajar`, `${GURU}/pengumuman`, LAD, PRESENSI]) {
      assert.equal(cariSemua(gambar(jalur).pohon, (_e, n) => n === 'JejakHalaman').length, 0, jalur);
    }
  });

  it('jarak isi desain sama dengan halaman admin berdesain; halaman lama memakai wadah semula', () => {
    const wadah = (jalur) => cariNama(gambar(jalur).isi.props.children, 'Container').props.sx;
    const tema = { breakpoints: { values: { xl: 1536 } }, typography: {}, admin: { warna: {} } };
    assert.equal(wadah(`${GURU}/perangkat-ajar`)(tema).padding, '32px 32px 48px !important');
    assert.equal(wadah(`${GURU}/pengumuman/12`)(tema).padding, '32px 32px 48px !important');
    assert.equal(wadah(`${GURU}/laporan-kalender`)(tema).padding, '32px 32px 48px !important');
    assert.deepEqual(wadah(`${GURU}/pengumuman/12/lain`), { maxWidth: 'xl', marginTop: '5px' });
    // Prop bawaan Container (lg) punya aturan @media sendiri yang mengalahkan sx, jadi prop-nya ikut xl.
    assert.equal(cariNama(gambar(LAD).isi.props.children, 'Container').props.maxWidth, 'xl');
  });
});

describe('tidak ada panggilan admin dari kerangka guru', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      portal: 'src/layouts/guru-sekolah/portalGuru.js',
      sidebar: 'src/layouts/admin-sekolah/SidebarAdmin.jsx',
      bilah: 'src/layouts/admin-sekolah/BilahAtasAdmin.jsx',
      cari: 'src/layouts/admin-sekolah/PencarianAdmin.jsx',
    }, {
      tiruan: {
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async (j) => { globalThis.__uji.panggilan.push(j); return { data: {} }; }, post: async (j) => { globalThis.__uji.panggilan.push(j); return { data: {} }; } };',
        'useDebouncedValue$': 'export default (nilai) => nilai;',
        '(^|/)DaftarMenuSidebar$': 'export default function DaftarMenuSidebar() { return null; }',
        'fokusMenu$': 'export const usePertahankanFokusMenu = () => {};',
        'header/ProfileMenu$': kosong('ProfileMenu'),
        'useGenerasiSesi$': 'export default () => 0;',
        '^react-helmet$': 'export function Helmet() { return null; }',
      },
    });
  });

  const pasang = () => {
    const kueri = [];
    globalThis.window = { addEventListener() {}, removeEventListener() {} };
    globalThis.__uji = {
      panggilan: [], state: { user: akun(['guru_mapel', 'presensi_pegawai']), customizer: {} },
      location: { pathname: GURU }, dispatch: () => {}, navigate: () => {},
      useQuery: (o) => { kueri.push(o); return { data: undefined }; },
    };
    return kueri;
  };

  it('sidebar, bilah atas, dan pencarian tidak memanggil rute admin-sekolah; pencarian hanya menu', async () => {
    const portal = m.portal.PORTAL_GURU;
    const kueri = pasang();
    let menuItems;
    renderDangkal(() => { menuItems = portal.useMenu(); return null; });
    const sidebar = renderDangkal(m.sidebar.default, { desktop: true, menuItems, portal }).render();
    renderDangkal(m.bilah.default, { desktop: true, ponsel: false, menuItems, portal }).render();
    const layar = renderDangkal(m.cari.default.render, { menuItems, portal });
    cariNama(layar.render(), 'InputBase').props.onChange({ target: { value: 'perangkat' } });
    const hasil = layar.render();

    for (const o of kueri.filter((k) => k.enabled !== false && k.queryFn)) await o.queryFn({});
    assert.deepEqual(globalThis.__uji.panggilan.filter((j) => /admin-sekolah/.test(j)), []);
    assert.equal(cariNama(hasil, 'InputBase').props.placeholder, 'Cari menu');
    assert.deepEqual(cariSemua(hasil, (el) => el.props.role === 'group').map((el) => el.props['aria-label']), ['Menu']);

    const daftar = cariSemua(sidebar, (_e, n) => n === 'DaftarMenuAdmin')[0];
    assert.deepEqual(daftar.props.hitungan, {});
    assert.equal(daftar.props.label, 'Menu guru');
    assert.equal(cariSemua(sidebar, (el) => el.props['aria-label'] === 'Abseninaja, ke dasbor')[0].props.to, GURU);
    assert.match(teksPohon(sidebar), /Guru/);
    assert.doesNotMatch(teksPohon(sidebar), /Admin Sekolah/);
  });

  it('menu akun menyebut Guru dan nama sekolah; portal Arsip berberanda sendiri', () => {
    pasang();
    const bilah = renderDangkal(m.bilah.default, { desktop: true, ponsel: false, menuItems: [], portal: m.portal.PORTAL_GURU }).render();
    assert.equal(cariNama(bilah, 'ProfileMenu').props.keteranganAkun, 'Guru, SMK Contoh');
    assert.equal(m.portal.PORTAL_GURU_ARSIP.akar, ARSIP);
  });
});
