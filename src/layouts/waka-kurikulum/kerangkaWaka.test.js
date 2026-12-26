// Portal Waka Kurikulum berkerangka desain baru: penentuan kerangka, halaman berdesain, susunan menu (tidak ada menu yang
// hilang), lencana tanpa N+1, dan komponen tampilan bersama.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariNama, cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { pakaiIsiDesainWaka, pakaiKerangkaWaka } from '../../theme/admin/rute.js';
import { kelompokkanMenu } from '../admin-sekolah/kelompokMenu.js';
import { jejakMenu } from '../admin-sekolah/jejakMenu.js';

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const persona = (...kode) => kode.map((k) => ({ kode: k }));
const akun = (kode = ['waka_kurikulum'], lain = {}) => ({
  role: 'pegawai', accessToken: token, userId: 7, sekolahId: 's-1', name: 'Anwar Sanusi', sekolahNama: 'SMK Contoh',
  daftarPersona: persona(...kode), fiturAktif: [], fiturAktifDiketahui: true, ...lain,
});
const AKAR = '/dashboard/waka-kurikulum';
const kosong = (nama) => `export default function ${nama}() { return null; }`;
const daun = (menu) => menu.flatMap((i) => {
  if (i.subheader) return [];
  return i.children ? daun(i.children) : [[i.title, i.href]];
});

describe('penentuan kerangka Waka', () => {
  it('semua alamat portal Waka, juga berhuruf besar, hanya untuk yang berpersona', () => {
    for (const jalur of [AKAR, `${AKAR}/`, `${AKAR}/perangkat-ajar/guru/3`, `${AKAR}/beban-mengajar`, `${AKAR}/kelas`, '/Dashboard/Waka-Kurikulum/ARSIP']) {
      assert.equal(pakaiKerangkaWaka(jalur, true), true, jalur);
      assert.equal(pakaiKerangkaWaka(jalur, false), false, jalur);
    }
    for (const jalur of [`${AKAR}-lain`, '/dashboard/guru-sekolah', '/dashboard/presensi-pegawai', '/akun/ganti-password', '/']) {
      assert.equal(pakaiKerangkaWaka(jalur, true), false, jalur);
    }
  });

  it('isi berdesain baru hanya halaman yang ada di rancangan; bagian lain tampil seperti semula', () => {
    for (const jalur of [
      AKAR, `${AKAR}/`, `${AKAR}/perangkat-ajar`, `${AKAR}/perangkat-ajar/guru/3`, `${AKAR}/perangkat-ajar/guru/3/validasi/a1`,
      `${AKAR}/perangkat-ajar/permintaan-buka-kunci`, `${AKAR}/deadline`, `${AKAR}/deadline/tambah`, `${AKAR}/deadline/edit/a1`,
      `${AKAR}/laporan-kalender`, `${AKAR}/arsip`, `${AKAR}/beban-mengajar`, `${AKAR}/cakupan-tp`,
      `${AKAR}/mata-pelajaran`, `${AKAR}/guru-mapel`, `${AKAR}/waktu`, `${AKAR}/jadwal-mapel`, `${AKAR}/agenda-akademik`,
    ]) assert.equal(pakaiIsiDesainWaka(jalur), true, jalur);
    for (const jalur of [
      `${AKAR}/beban-mengajar/lain`, `${AKAR}/cakupan-tp-lain`, `${AKAR}/sesi`, `${AKAR}/guru-piket`, `${AKAR}/guru-pengganti`,
      `${AKAR}/jadwal-mapel/edit/a1`, `${AKAR}/kelas`, `${AKAR}/laporan-kalender/lain`, `${AKAR}/arsip-lain`, '/dashboard/admin-sekolah',
    ]) assert.equal(pakaiIsiDesainWaka(jalur), false, jalur);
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
        },
      });
      FullLayout = mod.tata.default;
    });
    const terpasang = (user, pathname) => {
      globalThis.__uji = { state: { user, customizer: { activeMode: 'light' } }, location: { pathname } };
      const hasil = renderDangkal(FullLayout).render();
      return ['KerangkaAdmin', 'KerangkaWaka', 'KerangkaKepsek', 'KerangkaGuru', 'KerangkaPresensi', 'SidebarLama', 'HeaderLama']
        .filter((n) => cariNama(hasil, n));
    };

    it('akun Waka di portalnya memakai KerangkaWaka tanpa sidebar dan header lama, juga bila merangkap', () => {
      for (const kode of [[], ['guru_mapel'], ['kepala_sekolah'], ['presensi_pegawai', 'guru_bk']]) {
        for (const jalur of [AKAR, `${AKAR}/deadline`, `${AKAR}/kelas`]) {
          assert.deepEqual(terpasang(akun(['waka_kurikulum', ...kode]), jalur), ['KerangkaWaka'], `${kode} ${jalur}`);
        }
      }
    });

    it('akun tanpa persona Waka dan halaman di luar portal Waka tidak berubah', () => {
      assert.deepEqual(terpasang(akun(['guru_mapel']), AKAR), ['SidebarLama', 'HeaderLama']);
      assert.deepEqual(terpasang(akun(['waka_kurikulum']), '/dashboard/presensi-pegawai'), ['KerangkaWaka']);
      assert.deepEqual(terpasang(akun(['waka_kurikulum', 'guru_mapel']), '/dashboard/guru-sekolah'), ['KerangkaGuru']);
      assert.deepEqual(terpasang(akun(['waka_kurikulum', 'kepala_sekolah']), '/dashboard/kepala-sekolah'), ['KerangkaKepsek']);
    });
  });
});

describe('menu dan lencana', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      menu: 'src/layouts/waka-kurikulum/useMenuWaka.js',
      hitungan: 'src/layouts/waka-kurikulum/useHitunganWaka.js',
      portal: 'src/layouts/waka-kurikulum/portalKerangkaWaka.js',
      data: 'src/layouts/full/vertical/sidebar/MenuItemsWakaKurikulum.jsx',
      susun: 'src/layouts/full/vertical/sidebar/menuSekolah.js',
    }, {
      tiruan: {
        'useAksesLad$': 'export default () => ({ boleh: false });',
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async (url, opsi) => { globalThis.__uji.panggil.push([url, opsi?.params]); return globalThis.__uji.jawab(url); } };',
      },
    });
  });

  const menu = (user, fitur = ['waka-akses-v1']) => {
    const kueri = [];
    globalThis.__uji = {
      state: { user, customizer: {} }, location: { pathname: AKAR },
      useQuery: (o) => {
        kueri.push(o.queryKey[0]);
        if (o.queryKey[0] === 'waka-akses') return { data: fitur };
        if (o.queryKey[0] === 'jurusan-fitur-status') return { data: { enabled: true } };
        return { data: undefined };
      },
    };
    let hasil;
    renderDangkal(() => { hasil = m.menu.default(); return null; });
    return { hasil, kueri };
  };

  it('susunan, urutan, dan ikon menu mengikuti rancangan', () => {
    const { hasil } = menu(akun());
    const grup = kelompokkanMenu(hasil);
    assert.deepEqual(grup.map((g) => g.label), ['Pantau', 'Penyusunan Jadwal', 'Monitoring Harian', 'Data Sekolah']);
    assert.deepEqual(grup[0].items.map((i) => i.title), ['Dashboard', 'Perangkat Ajar', 'Beban Mengajar', 'Cakupan TP', 'Laporan Kalender']);
    assert.deepEqual(grup[0].items[1].children.map((i) => i.title), ['Daftar Guru', 'Permintaan Buka Kunci', 'Tenggat', 'Arsip']);
    assert.deepEqual(grup[1].items.map((i) => i.title), ['Mata Pelajaran', 'Guru Mata Pelajaran', 'Jam Pelajaran', 'Jadwal Pelajaran', 'Agenda Akademik']);
    assert.deepEqual(grup[2].items.map((i) => i.title), ['Sesi Mengajar', 'Guru Piket', 'Guru Pengganti', 'Izin Pegawai']);
    assert.deepEqual(grup[3].items.map((i) => i.title), ['Kelas dan Jurusan', 'Kalender dan Waktu']);
    assert.deepEqual(grup[3].items[1].children.map((i) => i.title), ['Hari', 'Kategori Waktu', 'Tahun Ajaran dan Semester']);
    const namaIkon = grup.flatMap((g) => g.items.map((i) => i.icon.displayName));
    assert.deepEqual(namaIkon, [
      'home', 'buku', 'beban', 'cakup', 'lapor', 'jsmp', 'jsgm', 'jsjm', 'jsjd', 'jsag', 'ssmon', 'sspk', 'ssgt', 'ssiz', 'klsg', 'klsk',
    ].map((n) => `IkonMenuWaka(${n})`));
  });

  it('tidak ada menu Waka yang hilang, dengan atau tanpa dukungan server', () => {
    for (const fitur of [['waka-akses-v1'], []]) {
      const { hasil } = menu(akun(), fitur);
      const lama = m.susun.susunMenuPortal('waka-kurikulum', m.data.default, {
        aksesWaka: { didukung: fitur.length > 0, jurusan: fitur.length > 0 },
      });
      const urut = (daftar) => daun(daftar).map(([, href]) => href).sort();
      assert.deepEqual(urut(hasil), urut(lama), fitur.join());
    }
    assert.deepEqual(kelompokkanMenu(menu(akun(), []).hasil).map((g) => g.label), ['Pantau']);
  });

  it('menu peran lain akun ini tetap ada di bawah menu Waka, tanpa panggilan ke rute admin di luar status jurusan', () => {
    const { hasil, kueri } = menu(akun(['waka_kurikulum', 'guru_mapel']));
    const href = daun(hasil).map(([, h]) => h);
    assert.ok(href.includes('/dashboard/guru-sekolah'));
    assert.ok(href.indexOf('/dashboard/guru-sekolah') > href.indexOf(`${AKAR}/kelas`));
    assert.deepEqual([...new Set(kueri)].sort(), ['jurusan-fitur-status', 'waka-akses']);
  });

  it('subhalaman menandai menunya, dan Dashboard hanya cocok persis', () => {
    const { hasil } = menu(akun());
    const judul = (jalur) => jejakMenu(hasil, jalur).simpul.map((n) => n.title);
    assert.deepEqual(judul(AKAR), ['Dashboard']);
    assert.deepEqual(judul(`${AKAR}/perangkat-ajar/guru/3/validasi/a1`), ['Perangkat Ajar', 'Daftar Guru']);
    assert.deepEqual(judul(`${AKAR}/deadline/tambah`), ['Perangkat Ajar', 'Tenggat']);
    assert.deepEqual(judul(`${AKAR}/arsip`), ['Perangkat Ajar', 'Arsip']);
    assert.deepEqual(judul(`${AKAR}/tidak-dikenal`), []);
  });

  const lencana = (user, { total = 4, semester = [{ id: 's-lama', is_aktif: false }, { id: 's-ini', is_aktif: true }] } = {}) => {
    const kueri = [];
    globalThis.__uji = {
      state: { user, customizer: {} }, panggil: [],
      jawab: (url) => (url.endsWith('/referensi/semester') ? { data: { data: semester } } : { data: { data: [{}], meta: { total } } }),
      useQuery: (o) => {
        kueri.push(o);
        if (o.queryKey[0] === 'perangkat-ajar-semester-options') return { data: semester };
        return { data: { total, list: [] } };
      },
    };
    let hasil;
    renderDangkal(() => { hasil = m.hitungan.default(); return null; });
    return { hasil, kueri };
  };

  it('lencana Buka Kunci: dua permintaan tetap, antrean satu baris pada semester aktif', async () => {
    const { hasil, kueri } = lencana(akun(), { total: 120 });
    assert.deepEqual(hasil, { [`${AKAR}/perangkat-ajar/permintaan-buka-kunci`]: 120 });
    assert.equal(kueri.length, 2);
    assert.deepEqual(kueri.map((k) => k.enabled), [true, true]);
    await kueri[1].queryFn();
    assert.deepEqual(globalThis.__uji.panggil, [['/api/v1/waka-kurikulum/perangkat-ajar/permintaan-buka-kunci', { semester_ajaran_id: 's-ini', page: 1, limit: 1 }]]);
  });

  it('tanpa antrean tidak ada lencana; token kedaluwarsa dan akun bukan Waka tidak meminta apa pun', () => {
    assert.deepEqual(lencana(akun(), { total: 0 }).hasil, {});
    for (const user of [akun(['waka_kurikulum'], { accessToken: 'x.y.z' }), akun(['guru_mapel'])]) {
      assert.deepEqual(lencana(user).kueri.map((k) => k.enabled), [false, false]);
    }
  });

  it('pengaturan kerangka: tanpa pencarian dan jejak, halaman tanpa rancangan memakai jarak semula', () => {
    const p = m.portal.PORTAL_KERANGKA_WAKA;
    assert.equal(p.akar, AKAR);
    assert.equal(p.tanpaCari, true);
    assert.equal(p.tanpaJejak, true);
    assert.equal(p.kertasPenuh, undefined);
    assert.equal(p.labelAkun(), 'Waka Kurikulum');
    // Lonceng bersama, juga di kerangka presensi portal Waka.
    assert.equal(p.Lonceng?.name, 'LoncengNotifikasi');
    assert.equal(m.portal.PORTAL_WAKA_PRESENSI.Lonceng, p.Lonceng);
  });
});

describe('bilah atas', () => {
  let Bilah;
  before(async () => {
    const mod = await muatModulUji({ bilah: 'src/layouts/admin-sekolah/BilahAtasAdmin.jsx' }, {
      tiruan: { 'PencarianAdmin\\.jsx$': kosong('PencarianAdmin'), 'vertical/header/ProfileMenu$': kosong('ProfileMenu') },
    });
    Bilah = mod.bilah.default;
  });
  const render = (portal, { desktop = true, ponsel = false } = {}) => {
    globalThis.__uji = { state: { user: akun(), customizer: {} } };
    return renderDangkal(Bilah, { desktop, ponsel, menuItems: [], portal }).render();
  };
  const tombol = (pohon) => cariSemua(pohon, (e) => Boolean(e.props['aria-label'])).map((e) => e.props['aria-label']);

  it('portal tanpa pencarian hanya memuat tombol menu dan akun, dengan logo saat sidebar tersembunyi', () => {
    const lebar = render({ tanpaCari: true });
    assert.equal(cariNama(lebar, 'PencarianAdmin'), null);
    assert.equal(cariNama(lebar, 'LogoAbseninaja'), null);
    const sempit = render({ tanpaCari: true }, { desktop: false, ponsel: true });
    assert.ok(cariNama(sempit, 'LogoAbseninaja'));
    assert.ok(!tombol(sempit).includes('Cari'));
  });

  it('bawaan (Admin Sekolah) tidak berubah: pencarian di desktop, tombol cari di ponsel', () => {
    // Bilah bawaan memasang pintasan papan tik di window.
    globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };
    try {
      assert.ok(cariNama(render({}), 'PencarianAdmin'));
      assert.ok(tombol(render({}, { desktop: false, ponsel: true })).includes('Cari'));
    } finally {
      delete globalThis.window;
    }
  });
});

describe('tampilan bersama', () => {
  let t;
  before(async () => {
    t = await muatModulUji({
      kepala: 'src/apps/waka-kurikulum/tampilan/KepalaHalaman.jsx',
      kartu: 'src/apps/waka-kurikulum/tampilan/Kartu.jsx',
      label: 'src/apps/waka-kurikulum/tampilan/LabelStatus.jsx',
      keadaan: 'src/apps/waka-kurikulum/tampilan/Keadaan.jsx',
      pemilih: 'src/apps/waka-kurikulum/tampilan/PemilihSemesterWaka.jsx',
      alat: 'src/apps/waka-kurikulum/tampilan/Alat.jsx',
    }, { tiruan: { 'umum/Dropdown\\.jsx$': kosong('Dropdown') } });
  });
  const render = (komponen, props) => { globalThis.__uji = {}; return renderDangkal(komponen, props).render(); };

  it('kepala halaman: potongan kosong dilewati dan tombol kembali memanggil pemiliknya', () => {
    let kembali = 0;
    const pohon = render(t.kepala.default, { judul: 'Sari Rahayu', sub: ['NIP 1', '', 'Semester Ganjil'], kembali: { label: 'Daftar guru', onClick: () => { kembali += 1; } } });
    assert.equal(cariSemua(pohon, (e) => e.props['aria-hidden'] === 'true').length, 1);
    cariSemua(pohon, (e) => e.type === 'button')[0].props.onClick();
    assert.equal(kembali, 1);
    assert.match(teksPohon(pohon), /Sari Rahayu/);
  });

  it('label status memakai teks dan warna rancangan', () => {
    for (const [props, kelas, teks] of [
      [{ status: 'disetujui' }, 'wtg d', 'Disetujui'], [{ status: 'menunggu_validasi' }, 'wtg m', 'Menunggu validasi'],
      [{ status: 'perlu_revisi' }, 'wtg r', 'Perlu revisi'], [{ status: 'belum_unggah' }, 'wtg b', 'Belum diunggah'],
      [{ status: 'lewat' }, 'wtg l', 'Lewat tenggat'], [{ nada: 'b', teks: 'Versi 2' }, 'wtg b', 'Versi 2'],
    ]) {
      const pohon = render(t.label.default, props);
      assert.equal(pohon.props.className, kelas, teks);
      assert.equal(pohon.props.children, teks);
    }
  });

  it('keadaan gagal tanpa onUlang tidak memberi tombol; banner arsip membuka arsip', () => {
    assert.equal(cariSemua(render(t.keadaan.KeadaanGagal, { judul: 'Gagal' }), (e) => e.type === 'button').length, 0);
    let buka = 0;
    cariSemua(render(t.keadaan.BannerArsip, { onBukaArsip: () => { buka += 1; } }), (e) => e.type === 'button')[0].props.onClick();
    assert.equal(buka, 1);
  });

  it('pemilih semester menandai yang aktif dan mengembalikan id asli', () => {
    let pilih;
    const pohon = render(t.pemilih.default, {
      options: [{ id: 's-1', label: 'Ganjil 2026/2027', is_aktif: true }, { id: 's-0', label: 'Genap 2025/2026' }], value: 's-1', onChange: (id) => { pilih = id; },
    });
    const dd = cariNama(pohon, 'Dropdown');
    assert.equal(dd.props.teks, 'Ganjil 2026/2027 (Aktif)');
    dd.props.onPilih('s-0');
    assert.equal(pilih, 's-0');
  });
});
