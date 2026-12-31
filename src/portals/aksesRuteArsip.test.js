// Akses per kombinasi persona pada susunan rute asli, menu samping, dan pemilih portal.
// Yang dipakai sungguhan: Router.jsx, pagar rute, registri, SidebarItems, ProfileMenu. Halaman diganti kosong.
import { Buffer } from 'node:buffer';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { matchRoutes } from 'react-router-dom';
import { cariNama, cariSemua, muatModulUji, namaElemen, renderDangkal, teksPohon } from '../utils/ujiKomponen.js';

const jwt = (isi) => `x.${Buffer.from(JSON.stringify(isi)).toString('base64url')}.y`;
const TOKEN = jwt({ exp: 4102444800 });
const akun = (role, ...kode) => ({
  role, accessToken: TOKEN, userId: 7, daftarPersona: kode.map((k) => ({ kode: k })),
});
const pegawai = (...kode) => akun('pegawai', ...kode);
const ARSIP = '/dashboard/guru-arsip';

let m;

before(async () => {
  m = await muatModulUji({
    rute: 'src/routes/Router.jsx',
    menu: 'src/layouts/full/vertical/sidebar/SidebarItems.jsx',
    daftar: 'src/layouts/full/vertical/sidebar/DaftarMenuSidebar.jsx',
    profil: 'src/layouts/full/vertical/header/ProfileMenu.jsx',
  }, {
    tiruan: {
      '^\\.\\./views/landing/routes$': 'export const landingRoutes = [];',
      '^\\.\\./(views|layouts)/': 'export default function Halaman() { return null; }',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: () => new Promise(() => {}) };',
      '(^|/)store/Store$': 'export const persistor = { purge: async () => {} };',
      '^react-router$': 'export const useLocation = () => globalThis.__uji.location; export const NavLink = () => null;',
      '^\\./NavItem$': 'export default function NavItem() { return null; }',
      '^\\./(NavCollapse|NavGroup/NavGroup)$': 'export default function Tiruan() { return null; }',
      'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
    },
  });
});

const PAGAR = new Set(['ProtectedRoute', 'GerbangMasukLad']);

function pasang(user, pathname, { dataKueri } = {}) {
  const kueri = [];
  globalThis.__uji = {
    state: { user: user ?? {}, customizer: {} },
    location: { pathname, search: '' },
    useQuery: (opsi) => {
      kueri.push(opsi);
      return { data: dataKueri?.(opsi), isLoading: false };
    },
    queryClient: { clear: () => {} },
    dispatch: () => {},
  };
  return kueri;
}

/** `'tampil'` bila semua pagar pada rantai rute meloloskan, selain itu tujuan pengalihan. */
function buka(user, pathname) {
  pasang(user, pathname);
  const cocok = matchRoutes(m.rute.default, pathname);
  assert.ok(cocok && cocok.at(-1).route.path !== '*', `rute ${pathname} tidak terdaftar`);
  for (const { route } of cocok) {
    if (route.element && PAGAR.has(namaElemen(route.element))) {
      const hasil = renderDangkal(route.element.type, route.element.props).render();
      if (namaElemen(hasil) === 'Navigate') return hasil.props.to;
      assert.equal(namaElemen(hasil), 'Outlet');
    }
  }
  return 'tampil';
}

const elemenAkhir = (pathname) => matchRoutes(m.rute.default, pathname).at(-1).route.element;

const PORTAL_LAIN = [
  '/dashboard/guru-sekolah', '/dashboard/guru-sekolah/perangkat-ajar', '/dashboard/guru-sekolah/arsip',
  '/dashboard/guru-lad', '/dashboard/guru-lad/profil', '/dashboard/guru-lad/kelas/9',
  '/dashboard/kepala-sekolah', '/dashboard/kepala-jurusan', '/dashboard/waka-kurikulum', '/dashboard/guru-bk',
];
const PORTAL_PERAN_LAIN = [
  '/dashboard/admin-sekolah', '/dashboard/super-admin', '/dashboard/admin-mitra-industri', '/dashboard/admin-kantin',
];

describe('rute dashboard/guru-arsip', () => {
  it('terbuka untuk pegawai berpersona guru_arsip dan memakai halaman Arsip yang sama', () => {
    assert.equal(buka(pegawai('guru_arsip'), ARSIP), 'tampil');
    assert.equal(elemenAkhir(ARSIP).type, elemenAkhir('/dashboard/guru-sekolah/arsip').type);
  });

  it('kombinasi dengan persona lain tetap membuka Arsip', () => {
    for (const kode of ['kepala_sekolah', 'kepala_jurusan', 'waka_kurikulum', 'guru_bk', 'koordinator_bk', 'guru_lad']) {
      assert.equal(buka(pegawai('guru_arsip', kode), ARSIP), 'tampil', kode);
    }
  });

  it('akun tanpa guru_arsip dialihkan', () => {
    assert.equal(buka(pegawai('guru_mapel'), ARSIP), '/dashboard/guru-sekolah');
    assert.equal(buka(pegawai('guru_lad'), ARSIP), '/dashboard/guru-lad');
    assert.equal(buka(pegawai(), ARSIP), '/forbidden');
    assert.equal(buka(akun('guru mandiri', 'guru_lad', 'guru_arsip'), ARSIP), '/forbidden');
    assert.equal(buka(akun('admin sekolah', 'guru_arsip'), ARSIP), '/forbidden');
    assert.equal(buka({ role: 'pegawai', accessToken: TOKEN, personas: ['guru_arsip'] }, ARSIP), '/forbidden');
    assert.equal(buka(null, ARSIP), '/login');
  });
});

describe('guru yang hanya memegang guru_arsip membuka URL portal lain', () => {
  it('portal pegawai lain, termasuk LAD, dikembalikan ke Arsip', () => {
    for (const jalur of PORTAL_LAIN) assert.equal(buka(pegawai('guru_arsip'), jalur), ARSIP, jalur);
  });

  it('portal tipe akun lain ditolak', () => {
    for (const jalur of PORTAL_PERAN_LAIN) assert.equal(buka(pegawai('guru_arsip'), jalur), '/forbidden', jalur);
  });

  it('halaman akun tetap dapat dibuka', () => {
    assert.equal(buka(pegawai('guru_arsip'), '/akun/ganti-password'), 'tampil');
  });
});

describe('pagar LAD tidak berubah untuk akun lain', () => {
  it('LAD tetap diputuskan server bagi yang punya portal lain atau belum punya persona', () => {
    for (const user of [
      pegawai('guru_lad'), pegawai('guru_mapel'), pegawai('guru_arsip', 'guru_lad'), pegawai('guru_arsip', 'kepala_jurusan'),
      pegawai(), akun('guru mandiri', 'guru_lad'), { role: 'pegawai', accessToken: TOKEN, personas: ['guru_lad'] },
    ]) {
      assert.equal(buka(user, '/dashboard/guru-lad'), 'tampil');
    }
  });

  it('diputuskan saat masuk: persona yang berubah di tengah halaman LAD tidak membuang isian', () => {
    const lad = masukLad(pegawai('guru_arsip', 'guru_lad'), '/dashboard/guru-lad/kelas/9');
    assert.equal(lad.pindah({ user: pegawai('guru_arsip') }), 'tampil');
    assert.equal(lad.pindah({ user: pegawai('guru_arsip', 'guru_lad') }), 'tampil');
    assert.equal(lad.pindah({ pathname: '/dashboard/guru-lad/kelas/9/siswa/3' }), 'tampil');
  });
});

/** Satu pagar LAD yang tetap terpasang selama persona, akun, atau rute anak berganti. */
function masukLad(user, pathname) {
  pasang(user, pathname);
  const pagar = matchRoutes(m.rute.default, pathname)
    .map((c) => c.route.element).find((el) => el && namaElemen(el) === 'GerbangMasukLad');
  const h = renderDangkal(pagar.type, pagar.props);
  const hasil = () => {
    const pohon = h.render();
    return namaElemen(pohon) === 'Navigate' ? pohon.props.to : 'tampil';
  };
  return {
    hasil,
    pindah: ({ user: akunBaru, pathname: jalur }) => {
      if (akunBaru) globalThis.__uji.state = { user: akunBaru };
      if (jalur) globalThis.__uji.location = { pathname: jalur, search: '' };
      return hasil();
    },
  };
}

describe('pagar LAD menilai ulang keputusannya', () => {
  const BERANDA = '/dashboard/guru-lad';
  const PROFIL = '/dashboard/guru-lad/profil';
  const sesiLama = { role: 'pegawai', accessToken: TOKEN, userId: 7, daftarPersona: null, personas: ['guru_mapel'] };

  it('daftarPersona yang datang terlambat mengalihkan akun hanya-arsip', () => {
    const lad = masukLad(sesiLama, BERANDA);
    assert.equal(lad.hasil(), 'tampil');
    assert.equal(lad.pindah({ user: { ...sesiLama, daftarPersona: [{ kode: 'guru_arsip' }] } }), ARSIP);
  });

  it('berpindah rute anak LAD sesudah guru_lad dicabut mengalihkan', () => {
    const lad = masukLad(pegawai('guru_arsip', 'guru_lad'), '/dashboard/guru-lad/kelas/9');
    assert.equal(lad.pindah({ user: pegawai('guru_arsip') }), 'tampil');
    assert.equal(lad.pindah({ pathname: PROFIL }), ARSIP);
  });

  it('akun berganti pada rute yang sama dinilai ulang', () => {
    const lad = masukLad(pegawai('guru_lad'), BERANDA);
    assert.equal(lad.pindah({ user: { ...pegawai('guru_arsip'), userId: 8 } }), ARSIP);
  });

  it('akun yang tidak boleh terdampak tetap di LAD', () => {
    for (const daftarPersona of [['guru_lad'], ['guru_arsip', 'guru_lad'], ['guru_mapel'], []]) {
      const lad = masukLad(sesiLama, BERANDA);
      const user = { ...sesiLama, daftarPersona: daftarPersona.map((kode) => ({ kode })) };
      assert.equal(lad.pindah({ user }), 'tampil', String(daftarPersona));
      assert.equal(lad.pindah({ pathname: PROFIL }), 'tampil', String(daftarPersona));
      assert.equal(lad.pindah({ user: { ...user, userId: 8 } }), 'tampil', String(daftarPersona));
    }
    const mandiri = masukLad(akun('guru mandiri', 'guru_lad'), BERANDA);
    assert.equal(mandiri.pindah({ pathname: PROFIL }), 'tampil');
  });
});

function menu(user, opsi) {
  const kueri = pasang(user, ARSIP, opsi);
  // SidebarItems menyusun menu lalu menyerahkannya ke DaftarMenuSidebar; render dangkal kedua membaca item yang digambar.
  const disusun = cariNama(renderDangkal(m.menu.default).render(), 'DaftarMenuSidebar');
  const pohon = renderDangkal(m.daftar.default, disusun.props).render();
  const item = cariSemua(pohon, (_el, nama) => nama === 'NavItem').map((el) => el.props.item);
  const judulGrup = cariSemua(pohon, (el) => Boolean(el.props.item?.subheader)).map((el) => el.props.item.subheader);
  return { item, judulGrup, kueri };
}
const tautan = (hasil) => hasil.item.map((x) => x.href);
// Probe LAD mengembalikan "boleh" (mis. dari tembolok lama).
const ladBoleh = { dataKueri: (opsi) => (opsi.queryKey?.[0] === 'lad' ? { msg: 'ok' } : undefined) };

describe('menu samping', () => {
  it('guru yang hanya memegang guru_arsip hanya melihat Arsip', () => {
    const hasil = menu(pegawai('guru_arsip'), ladBoleh);
    assert.deepEqual(hasil.item.map((x) => [x.title, x.href]), [['Arsip', ARSIP]]);
    assert.deepEqual(hasil.judulGrup, ['Guru Arsip']);
  });

  it('tidak mengirim satu pun kueri untuk portal lain', () => {
    const { kueri } = menu(pegawai('guru_arsip'));
    assert.deepEqual(kueri.filter((q) => q.enabled !== false).map((q) => q.queryKey), []);
  });

  it('persona lain mengikuti aturan menu yang ada, Arsip di bawahnya', () => {
    const kajur = tautan(menu(pegawai('guru_arsip', 'kepala_jurusan')));
    assert.ok(kajur.includes('/dashboard/kepala-jurusan'));
    assert.equal(kajur.at(-1), ARSIP);
    const lad = tautan(menu(pegawai('guru_arsip', 'guru_lad')));
    assert.deepEqual(lad, ['/dashboard/guru-lad', '/dashboard/guru-lad/profil', ARSIP]);
    // Jaring pengaman probe LAD tetap berlaku bagi akun yang punya portal lain.
    assert.ok(tautan(menu(pegawai('guru_mapel'), ladBoleh)).includes('/dashboard/guru-lad'));
  });

  it('guru mapel tidak mendapat menu portal Arsip', () => {
    assert.equal(tautan(menu(pegawai('guru_mapel'))).includes(ARSIP), false);
  });
});

describe('pemilih portal', () => {
  const pilihan = (user, pathname) => {
    pasang(user, pathname);
    const pohon = renderDangkal(m.profil.default).render();
    return cariSemua(pohon, (el, nama) => nama === 'Button' && Boolean(el.props.startIcon)).map((el) => teksPohon(el));
  };

  it('Guru Arsip tampil seperti persona lain', () => {
    assert.deepEqual(pilihan(pegawai('guru_arsip', 'kepala_jurusan'), '/dashboard/kepala-jurusan'), ['Guru Arsip']);
    assert.deepEqual(pilihan(pegawai('guru_arsip', 'kepala_jurusan'), ARSIP), ['Kepala Jurusan']);
  });

  it('tidak tampil bila hanya Arsip', () => {
    assert.deepEqual(pilihan(pegawai('guru_arsip'), ARSIP), []);
  });
});
