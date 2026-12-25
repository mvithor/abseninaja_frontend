// Portal kepala sekolah memakai kerangka admin sekolah: penentuan kerangka, susunan menu, dan tanpa panggilan admin.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import {
  pakaiIsiDesainGuru, pakaiIsiDesainKepsek, pakaiKerangkaAdmin, pakaiKerangkaKepsek,
} from '../../theme/admin/rute.js';
import { kelompokkanMenu, punyaRute } from '../admin-sekolah/kelompokMenu.js';
import { jejakMenu } from '../admin-sekolah/jejakMenu.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const persona = (...kode) => kode.map((k) => ({ kode: k }));
const akun = (kode = ['kepala_sekolah'], lain = {}) => ({
  role: 'pegawai', accessToken: token, userId: 7, sekolahId: 's-1', name: 'Bambang Hartono', sekolahNama: 'SMK Contoh',
  daftarPersona: persona(...kode), fiturAktif: ['presensi_pegawai'], fiturAktifDiketahui: true, ...lain,
});
const AKAR = '/dashboard/kepala-sekolah';
const PRESENSI = '/dashboard/presensi-pegawai';
const HALAMAN_PRESENSI = [PRESENSI, `${PRESENSI}/riwayat`, `${PRESENSI}/unduh`];
const ALAMAT_PRESENSI = [...HALAMAN_PRESENSI, `${PRESENSI}/`, `${PRESENSI}/unduh/`, '/Dashboard/Presensi-Pegawai/RIWAYAT'];
const sesi = (klaim) => `x.${btoa(JSON.stringify({ exp: 4_000_000_000, aksesPresensiWeb: klaim })).replace(/=+$/, '')}.y`;
const kosong = (nama) => `export default function ${nama}() { return null; }`;
const daun = (menu) => menu.flatMap((i) => {
  if (i.subheader) return [];
  return i.children ? daun(i.children) : [[i.title, i.href]];
});

describe('penentuan kerangka', () => {
  it('semua alamat portal kepala sekolah, juga berhuruf besar, hanya untuk yang berpersona', () => {
    for (const jalur of [AKAR, `${AKAR}/`, `${AKAR}/sesi`, `${AKAR}/kinerja-guru`, '/Dashboard/Kepala-Sekolah/PMB', `${AKAR.toUpperCase()}/SESI`]) {
      assert.equal(pakaiKerangkaKepsek(jalur, true), true, jalur);
      assert.equal(pakaiKerangkaKepsek(jalur, false), false, jalur);
      assert.equal(pakaiKerangkaAdmin(jalur, 'pegawai'), false, jalur);
    }
    for (const jalur of [`${AKAR}-lain`, '/dashboard/guru-sekolah', '/dashboard/admin-sekolah', '/akun/ganti-password', '/']) {
      assert.equal(pakaiKerangkaKepsek(jalur, true), false, jalur);
    }
  });

  it('rute Analitik Pembelajaran (LAD) juga berkerangka kepala sekolah, isinya tidak dianggap desain kepsek', () => {
    const LAD = '/dashboard/guru-lad';
    for (const jalur of [LAD, `${LAD}/`, `${LAD}/profil`, `${LAD}/kelas/3`, `${LAD}/kelas/3/siswa/9`, '/Dashboard/Guru-LAD/Profil']) {
      assert.equal(pakaiKerangkaKepsek(jalur, true), true, jalur);
      assert.equal(pakaiKerangkaKepsek(jalur, false), false, jalur);
      assert.equal(pakaiIsiDesainKepsek(jalur), false, jalur);
    }
    assert.equal(pakaiKerangkaKepsek(`${LAD}-lain`, true), false);
  });

  it('Presensi dan Unduh: kerangka kepala sekolah hanya bila akun bukan guru, isinya berdesain seperti milik guru', () => {
    for (const jalur of ALAMAT_PRESENSI) {
      assert.equal(pakaiKerangkaKepsek(jalur, true, false), true, jalur);
      assert.equal(pakaiKerangkaKepsek(jalur, true, true), false, jalur);
      assert.equal(pakaiKerangkaKepsek(jalur, false, false), false, jalur);
      assert.equal(pakaiIsiDesainKepsek(jalur), true, jalur);
      assert.equal(pakaiIsiDesainKepsek(jalur), pakaiIsiDesainGuru(jalur), jalur);
    }
    for (const jalur of [`${PRESENSI}/lain`, `${PRESENSI}/unduh/lain`, `${PRESENSI}-lain`]) {
      assert.equal(pakaiKerangkaKepsek(jalur, true, false), false, jalur);
      assert.equal(pakaiIsiDesainKepsek(jalur), false, jalur);
    }
  });

  it('semua halaman menu berdesain baru, termasuk Laporan Bulanan dan Laporan Kalender', () => {
    assert.equal(pakaiIsiDesainKepsek(`${AKAR}/sesi`), true);
    assert.equal(pakaiIsiDesainKepsek('/Dashboard/Kepala-Sekolah/SESI/'), true);
    assert.equal(pakaiIsiDesainKepsek(AKAR), true);
    for (const jalur of [`${AKAR}/laporan-bulanan`, `${AKAR}/laporan-kalender`, `${AKAR}/laporan-bulanan/`]) {
      assert.equal(pakaiIsiDesainKepsek(jalur), true, jalur);
    }
    for (const jalur of [`${AKAR}/sesi/lain`, '/dashboard/admin-sekolah/sesi', '/dashboard/admin-sekolah/laporan-kalender', '/dashboard/waka-kurikulum/laporan-kalender']) {
      assert.equal(pakaiIsiDesainKepsek(jalur), false, jalur);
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
          'KerangkaPresensi$': kosong('KerangkaPresensi'),
          'KerangkaWaka$': kosong('KerangkaWaka'),
          'KerangkaBk$': kosong('KerangkaBk'),
          'KerangkaPegawai$': kosong('KerangkaPegawai'),
        },
      });
      FullLayout = mod.tata.default;
    });
    const pohon = (user, pathname) => {
      globalThis.__uji = { state: { user, customizer: { activeMode: 'light' } }, location: { pathname } };
      return renderDangkal(FullLayout).render();
    };

    it('kepala sekolah di portalnya memakai KerangkaKepsek tanpa sidebar dan header lama', () => {
      for (const jalur of [AKAR, `${AKAR}/sesi`, `${AKAR}/Laporan-Bulanan`]) {
        const hasil = pohon(akun(['guru_mapel', 'kepala_sekolah']), jalur);
        assert.equal(cariSemua(hasil, (_e, n) => n === 'KerangkaKepsek').length, 1, jalur);
        for (const lama of ['SidebarLama', 'HeaderLama', 'Customizer', 'KerangkaAdmin']) assert.equal(cariNama(hasil, lama), null, `${lama} ${jalur}`);
      }
    });

    it('kepala sekolah di rute LAD tetap memakai KerangkaKepsek, juga bila merangkap guru', () => {
      for (const kode of [['kepala_sekolah'], ['kepala_sekolah', 'guru_lad'], ['kepala_sekolah', 'guru_mapel', 'waka_kurikulum']]) {
        for (const jalur of ['/dashboard/guru-lad', '/dashboard/guru-lad/profil', '/dashboard/guru-lad/kelas/3/siswa/9']) {
          const hasil = pohon(akun(kode), jalur);
          assert.equal(cariSemua(hasil, (_e, n) => n === 'KerangkaKepsek').length, 1, `${kode} ${jalur}`);
          for (const lama of ['SidebarLama', 'HeaderLama', 'Customizer', 'KerangkaGuru']) assert.equal(cariNama(hasil, lama), null, `${lama} ${jalur}`);
        }
      }
    });

    it('Waka dan Guru BK tanpa portal guru tetap di kerangka miliknya pada rute LAD', () => {
      for (const [kode, diharap] of [[['waka_kurikulum', 'guru_lad'], 'KerangkaWaka'], [['guru_bk', 'guru_lad'], 'KerangkaBk']]) {
        const hasil = pohon(akun(kode), '/dashboard/guru-lad');
        assert.equal(cariNama(hasil, 'KerangkaKepsek'), null, kode.join());
        assert.ok(cariNama(hasil, diharap), kode.join());
        assert.equal(cariNama(hasil, 'SidebarLama'), null, kode.join());
      }
    });

    const terpasang = (user, jalur) => {
      const hasil = pohon(user, jalur);
      return ['KerangkaAdmin', 'KerangkaKepsek', 'KerangkaGuru', 'KerangkaPresensi', 'KerangkaBk', 'KerangkaWaka', 'KerangkaPegawai', 'SidebarLama']
        .filter((n) => cariNama(hasil, n));
    };

    it('kepala sekolah bukan guru di Presensi dan Unduh memakai KerangkaKepsek, juga bila merangkap Waka, BK, atau kepala jurusan', () => {
      for (const kode of [[], ['waka_kurikulum'], ['guru_bk'], ['kepala_jurusan'], ['guru_lad']]) {
        for (const jalur of ALAMAT_PRESENSI) {
          assert.deepEqual(terpasang(akun(['kepala_sekolah', 'presensi_pegawai', ...kode]), jalur), ['KerangkaKepsek'], `${kode} ${jalur}`);
        }
      }
    });

    it('akun lain di Presensi dan Unduh tidak berubah', () => {
      const kasus = [
        [['kepala_sekolah', 'guru_mapel', 'presensi_pegawai'], 'KerangkaGuru'],
        [['kepala_sekolah', 'guru_arsip', 'presensi_pegawai'], 'KerangkaGuru'],
        [['guru_mapel', 'presensi_pegawai'], 'KerangkaGuru'],
        [['guru_arsip', 'presensi_pegawai'], 'KerangkaGuru'],
        [['presensi_pegawai'], 'KerangkaPresensi'],
        [['guru_bk', 'presensi_pegawai'], 'KerangkaBk'],
        [['waka_kurikulum', 'presensi_pegawai'], 'KerangkaWaka'],
        [['kepala_jurusan', 'presensi_pegawai'], 'KerangkaPegawai'],
      ];
      for (const [kode, diharap] of kasus) {
        for (const jalur of HALAMAN_PRESENSI) assert.deepEqual(terpasang(akun(kode), jalur), [diharap], `${kode} ${jalur}`);
      }
    });

    // Sejak portal Waka berkerangka desain baru, halamannya tidak lagi di kerangka lama (dan tetap bukan kerangka kepsek).
    it('kepala sekolah yang juga Waka di portal Waka memakai KerangkaWaka, bukan KerangkaKepsek atau sidebar lama', () => {
      const hasil = pohon(akun(['waka_kurikulum', 'kepala_sekolah']), '/dashboard/waka-kurikulum');
      assert.ok(cariNama(hasil, 'KerangkaWaka'));
      for (const lain of ['KerangkaKepsek', 'SidebarLama', 'HeaderLama']) assert.equal(cariNama(hasil, lain), null, lain);
    });

    it('halaman ganti sandi kepala sekolah tetap di KerangkaKepsek', () => {
      assert.deepEqual(terpasang(akun(['kepala_sekolah']), '/akun/ganti-password'), ['KerangkaKepsek']);
    });

    it('halaman peran lain dan akun tanpa persona tetap memakai kerangka lama', () => {
      const kasus = [
        [akun(['guru_mapel']), AKAR],
        [{ role: 'super admin' }, AKAR],
      ];
      for (const [user, jalur] of kasus) {
        const hasil = pohon(user, jalur);
        assert.equal(cariNama(hasil, 'KerangkaKepsek'), null, jalur);
        assert.ok(cariNama(hasil, 'SidebarLama'), jalur);
      }
    });
  });
});

describe('susunan menu', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      baru: 'src/layouts/kepala-sekolah/useMenuKepsek.js',
      lama: 'src/layouts/full/vertical/sidebar/SidebarItems.jsx',
    }, {
      tiruan: {
        '^react-router$': 'export const useLocation = () => globalThis.__uji.location;',
        '(^|/)DaftarMenuSidebar$': 'export default function DaftarMenuSidebar() { return null; }',
        'useAksesLad$': 'export default (opsi) => { globalThis.__uji.opsiLad?.push(opsi); return { boleh: Boolean(globalThis.__uji.lad) }; };',
        'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      },
    });
  });

  const menu = (user, { lad = false } = {}) => {
    const kueri = [];
    globalThis.__uji = {
      state: { user, customizer: {} }, location: { pathname: AKAR }, dispatch: () => {}, lad, opsiLad: [],
      useQuery: (o) => { kueri.push(o); return { data: undefined }; },
    };
    let hasil;
    renderDangkal(() => { hasil = m.baru.default(); return null; });
    return { hasil, kueri, opsiLad: globalThis.__uji.opsiLad };
  };
  const grup = (daftar) => kelompokkanMenu(daftar).map((g) => [g.label, g.items.map((i) => i.title)]);
  const DASAR = [
    ['Dasbor', ['Ringkasan']],
    ['Pantauan', ['Kehadiran Murid', 'Sesi Mengajar', 'Murid Perlu Perhatian', 'Kinerja Guru', 'Kehadiran Pegawai', 'PMB']],
    ['Laporan', ['Laporan Bulanan', 'Laporan Kalender']],
    ['Bantuan', ['Bantuan dan Sumber Data']],
  ];

  it('mengikuti rancangan, dengan kelompok Laporan sebelum Bantuan', () => {
    const { hasil, kueri } = menu(akun());
    assert.deepEqual(grup(hasil), DASAR);
    assert.deepEqual(kueri, [], 'menu tidak meminta data apa pun sendiri');
    const ikon = Object.fromEntries(hasil.filter((i) => i.title).map((i) => [i.title, i.icon.name]));
    assert.equal(ikon['Sesi Mengajar'], 'IkonSesiMengajar');
    assert.equal(ikon['Kinerja Guru'], 'IkonKinerjaGuru');
    assert.equal(ikon.PMB, 'IconBuildingSkyscraper');
    assert.equal(ikon['Kehadiran Murid'], 'IconCalendarCheck');
  });

  it('fitur presensi mati menyembunyikan Kehadiran Pegawai', () => {
    assert.ok(!daun(menu(akun(undefined, { fiturAktif: [] })).hasil).some(([judul]) => judul === 'Kehadiran Pegawai'));
  });

  it('menu peran lain tetap ada di bawah, dengan judul kelompoknya, sama dengan sidebar lama', () => {
    const keadaan = [
      [['kepala_sekolah', 'guru_mapel', 'presensi_pegawai'], false],
      [['kepala_sekolah', 'kepala_jurusan', 'waka_kurikulum', 'guru_bk'], false],
      [['kepala_sekolah', 'guru_arsip'], false],
      [['kepala_sekolah', 'guru_lad'], false],
      [['kepala_sekolah', 'guru_mapel'], true],
    ];
    for (const [kode, lad] of keadaan) {
      const user = akun(kode);
      const { hasil } = menu(user, { lad });
      const baru = daun(hasil);
      const lama = daun(renderDangkal(m.lama.default).render().props.menuItems).filter(([, href]) => punyaRute({ href }));
      assert.deepEqual([...baru].sort(), [...lama].sort(), kode.join());
      assert.deepEqual(grup(hasil).slice(0, 4), DASAR, kode.join());
      assert.ok(grup(hasil).length > 4 || lama.length === daun(hasil.slice(0, 14)).length, kode.join());
    }
    const { hasil } = menu(akun(['kepala_sekolah', 'guru_mapel', 'waka_kurikulum']));
    assert.deepEqual(grup(hasil).slice(4).map(([label]) => label), ['Dashboard Waka Kurikulum', 'Dashboard Guru Sekolah']);
  });

  it('menu tanpa halaman disembunyikan, juga induk yang tidak punya anak berhalaman', () => {
    const { hasil } = menu(akun(['kepala_sekolah', 'kepala_jurusan']));
    const semua = (daftar) => daftar.flatMap((i) => (i.subheader ? [] : [i, ...semua(i.children ?? [])]));
    for (const item of semua(hasil)) assert.ok(item.children ? item.children.length > 0 : punyaRute(item), item.title);
  });

  it('LAD tidak di-probe pada sesi presensi terbatas', () => {
    const { opsiLad } = menu(akun());
    assert.deepEqual(opsiLad, [{ aktif: true }]);
  });

  it('Presensi dan Unduh ada di menu; /riwayat menyorot Presensi', () => {
    const { hasil } = menu(akun(['kepala_sekolah', 'presensi_pegawai']));
    assert.deepEqual(grup(hasil).at(-1), ['Presensi Pegawai', ['Presensi', 'Unduh']]);
    const sorot = (jalur) => jejakMenu(hasil, jalur).simpul.map((n) => n.title);
    assert.deepEqual(sorot(PRESENSI), ['Presensi']);
    assert.deepEqual(sorot(`${PRESENSI}/riwayat`), ['Presensi']);
    assert.deepEqual(sorot('/Dashboard/Presensi-Pegawai/Riwayat/'), ['Presensi']);
    assert.deepEqual(sorot(`${PRESENSI}/unduh`), ['Unduh']);
  });

  it('alamat di luar menu tidak menyorot Ringkasan', () => {
    const { hasil } = menu(akun());
    assert.deepEqual(jejakMenu(hasil, `${AKAR}/tak-ada`).simpul, []);
    assert.deepEqual(jejakMenu(hasil, AKAR).simpul.map((n) => n.title), ['Ringkasan']);
    assert.deepEqual(jejakMenu(hasil, '/Dashboard/Kepala-Sekolah/SESI').simpul.map((n) => n.title), ['Sesi Mengajar']);
  });
});

describe('kerangka kepala sekolah', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      kepsek: 'src/layouts/kepala-sekolah/KerangkaKepsek.jsx',
      kerangka: 'src/layouts/admin-sekolah/KerangkaAdmin.jsx',
    }, {
      tiruan: {
        'susunTemaAdmin\\.js$': 'export const susunTemaAdmin = (luar) => ({ ...luar, tandaAdmin: true, admin: { warna: { latarHalaman: "kertas" } } });',
        'SidebarAdmin\\.jsx$': kosong('SidebarAdmin'),
        'BilahAtasAdmin\\.jsx$': kosong('BilahAtasAdmin'),
        'useMenuKepsek\\.js$': 'export default () => [];',
        'useMenuAdmin\\.js$': 'export default () => { throw new Error("menu admin tidak boleh dipakai"); };',
        'useGenerasiSesi$': 'export default () => 0;',
        '^react-helmet$': 'export function Helmet() { return null; }',
        'theme/susunTema\\.js$': 'export const susunTema = (opsi) => ({ palette: { mode: opsi.mode, background: { default: "putih" } } });',
        '^@mui/material$': "const m = require('uji:pabrik')('material'); m.useTheme = () => ({ direction: 'ltr', palette: { mode: globalThis.__uji.modeTema || 'light', background: { default: 'abu' } } }); module.exports = m;",
      },
    });
  });

  const gambar = (pathname, { mode = 'light' } = {}) => {
    const customizer = { activeMode: mode, activeTheme: 'BLUE_THEME', borderRadius: 7, isLanguage: 'en', isLayout: 'boxed' };
    globalThis.__uji = { state: { customizer, user: akun() }, location: { pathname }, modeTema: mode };
    const luar = renderDangkal(m.kepsek.default, { halaman: 'isi' }).render();
    assert.equal(luar.type, m.kerangka.default, 'memakai KerangkaAdmin yang sama, bukan salinan');
    const pohon = renderDangkal(m.kerangka.default, luar.props).render();
    const penyedia = cariSemua(pohon, (_e, n) => n === 'ThemeProvider');
    const isi = penyedia.find((el) => cariNama(el.props.children, 'Container'));
    return { pohon, isi, portal: luar.props.portal, utama: cariSemua(pohon, (el) => el.props.className === 'page-wrapper')[0] };
  };

  it('latar kertas di semua halaman, dan isinya bertema admin', () => {
    for (const [jalur, desain] of [[AKAR, true], [`${AKAR}/laporan-bulanan`, true], [`${AKAR}/laporan-kalender`, true], [`${AKAR}/sesi`, true]]) {
      const { utama, isi } = gambar(jalur);
      assert.equal(utama.props.style.backgroundColor, 'kertas', jalur);
      assert.equal(Boolean(isi.props.theme.tandaAdmin), desain, jalur);
    }
  });

  it('Presensi dan Unduh: portal yang sama dengan Ringkasan, latar kertas, tema admin, dan jarak desain, juga di tema gelap', () => {
    const beranda = gambar(AKAR).portal;
    const tema = { breakpoints: { values: { xl: 1536 } }, typography: { fontFamily: 'huruf' }, admin: { warna: { tinta900: 'tinta', fokus: 'fokus' } } };
    for (const jalur of ALAMAT_PRESENSI) {
      for (const mode of ['light', 'dark']) {
        const { portal, utama, isi } = gambar(jalur, { mode });
        assert.equal(portal, beranda, `${jalur}: pindah halaman tidak mengganti pengaturan kerangka`);
        assert.equal(utama.props.style.backgroundColor, 'kertas', jalur);
        assert.equal(isi.props.theme.tandaAdmin, true, jalur);
        assert.equal(isi.props.theme.palette.mode, 'light', jalur);
        const [desain] = [cariNama(isi.props.children, 'Container').props.sx].flat();
        assert.equal(desain(tema).padding, '32px 32px 48px !important', jalur);
        assert.equal(desain(tema).fontFamily, 'huruf', jalur);
      }
    }
  });

  it('rute LAD: tampilan isi tidak disentuh (tanpa latar kertas dan jarak desain), menu dan portal kepsek sama', () => {
    const lad = gambar('/dashboard/guru-lad/profil');
    assert.equal(lad.utama.props.style.backgroundColor, 'abu');
    assert.equal(Boolean(lad.isi.props.theme.tandaAdmin), false);
    assert.deepEqual(cariNama(lad.isi.props.children, 'Container').props.sx, { maxWidth: 'lg', marginTop: '5px' });
    const beranda = gambar(AKAR).portal;
    assert.equal(lad.portal.useMenu, beranda.useMenu);
    assert.equal(lad.portal.akar, AKAR);
    assert.equal(lad.portal.labelMenu, beranda.labelMenu);
    assert.equal(gambar('/dashboard/guru-lad').portal, lad.portal, 'nilai tetap, bukan objek baru tiap render');
  });

  it('preferensi gelap: portal dan isinya tetap terang, tanpa tombol pengaturan', () => {
    const { pohon, isi } = gambar(`${AKAR}/laporan-bulanan`, { mode: 'dark' });
    assert.equal(isi.props.theme.palette.mode, 'light');
    assert.equal(cariSemua(pohon, (_e, n) => n === 'CssBaseline').length, 1);
    assert.equal(cariSemua(pohon, (_e, n) => n === 'Customizer').length, 0);
  });

  it('tanpa jejak halaman di atas judul', () => {
    for (const jalur of [AKAR, `${AKAR}/sesi`, `${AKAR}/laporan-bulanan`]) {
      assert.equal(cariSemua(gambar(jalur).pohon, (_e, n) => n === 'JejakHalaman').length, 0, jalur);
    }
  });

  it('jarak isi sama dengan halaman admin berdesain, juga pada Laporan', () => {
    const wadah = (jalur) => cariNama(gambar(jalur).isi.props.children, 'Container').props.sx;
    const tema = { breakpoints: { values: { xl: 1536 } }, typography: {}, admin: { warna: {} } };
    for (const jalur of [`${AKAR}/laporan-bulanan`, `${AKAR}/sesi`]) {
      assert.equal(wadah(jalur)(tema).padding, '32px 32px 48px !important', jalur);
    }
  });
});

describe('tidak ada panggilan admin dari kerangka kepala sekolah', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      portal: 'src/layouts/kepala-sekolah/portalKepsek.js',
      kerangka: 'src/layouts/admin-sekolah/KerangkaAdmin.jsx',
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
      panggilan: [], state: { user: akun(['kepala_sekolah', 'guru_mapel'], { bentukPendidikan: 'MA' }), customizer: {} },
      location: { pathname: AKAR }, dispatch: () => {}, navigate: () => {},
      useQuery: (o) => { kueri.push(o); return { data: undefined }; },
    };
    return kueri;
  };

  it('sidebar, bilah atas, dan pencarian tidak memanggil rute admin-sekolah', async () => {
    const portal = m.portal.PORTAL_KEPSEK;
    const kueri = pasang();
    let menuItems;
    renderDangkal(() => { menuItems = portal.useMenu(); return null; });
    const sidebar = renderDangkal(m.sidebar.default, { desktop: true, menuItems, portal }).render();
    renderDangkal(m.bilah.default, { desktop: true, ponsel: false, menuItems, portal }).render();
    const layar = renderDangkal(m.cari.default.render, { menuItems, portal });
    cariNama(layar.render(), 'InputBase').props.onChange({ target: { value: 'kehadiran' } });
    const hasil = layar.render();

    for (const o of kueri.filter((k) => k.enabled !== false && k.queryFn)) await o.queryFn({});
    assert.deepEqual(globalThis.__uji.panggilan.filter((j) => /admin-sekolah/.test(j)), []);

    // Pencarian hanya menu: teksnya, grupnya, dan hasilnya.
    assert.equal(cariNama(hasil, 'InputBase').props.placeholder, 'Cari menu');
    assert.equal(cariNama(hasil, 'InputBase').props.inputProps['aria-label'], 'Cari menu');
    assert.deepEqual(cariSemua(hasil, (el) => el.props.role === 'group').map((el) => el.props['aria-label']), ['Menu']);

    // Sidebar: tautan logo, jabatan, tanpa lencana hitungan.
    const daftar = cariSemua(sidebar, (_e, n) => n === 'DaftarMenuAdmin')[0];
    assert.deepEqual(daftar.props.hitungan, {});
    assert.equal(daftar.props.label, 'Menu kepala sekolah');
    assert.equal(cariSemua(sidebar, (el) => el.props['aria-label'] === 'Abseninaja, ke dasbor')[0].props.to, AKAR);
    assert.match(teksPohon(sidebar), /Kepala Madrasah/);
    assert.doesNotMatch(teksPohon(sidebar), /Admin Sekolah/);
  });

  it('sesi presensi terbatas: kerangka kepala sekolah tidak memanggil apa pun', () => {
    // Server hanya memberi klaim SAJA pada akun berpersona tunggal; diuji juga bila persona berubah di tengah sesi.
    const portal = m.portal.PORTAL_KEPSEK;
    const kueri = pasang();
    globalThis.__uji.state.user = akun(['kepala_sekolah', 'presensi_pegawai'], { accessToken: sesi('SAJA') });
    globalThis.__uji.location = { pathname: PRESENSI };
    let menuItems;
    renderDangkal(() => { menuItems = portal.useMenu(); return null; });
    renderDangkal(m.sidebar.default, { desktop: true, menuItems, portal }).render();
    const bilah = renderDangkal(m.bilah.default, { desktop: true, ponsel: false, menuItems, portal }).render();
    renderDangkal(m.cari.default.render, { menuItems, portal }).render();
    // Lonceng kepala sekolah: di sesi terbatas tidak tampil, dan kuerinya ikut mati.
    const lonceng = cariNama(bilah, 'LoncengNotifikasi');
    assert.equal(lonceng.props.akar, AKAR);
    assert.equal(renderDangkal(lonceng.type, lonceng.props).render(), null);

    assert.ok(kueri.every((o) => o.enabled === false), 'semua kueri dimatikan');
    assert.deepEqual(globalThis.__uji.panggilan, []);
  });

  it('menu akun menyebut jabatan dan nama sekolah', () => {
    pasang();
    const bilah = renderDangkal(m.bilah.default, { desktop: true, ponsel: false, menuItems: [], portal: m.portal.PORTAL_KEPSEK }).render();
    assert.equal(cariNama(bilah, 'ProfileMenu').props.keteranganAkun, 'Kepala Madrasah, SMK Contoh');
  });
});
