// Akun berkerangka baru tidak boleh jatuh ke kerangka lama: tiap gabungan portal ditelusuri dari menu kerangkanya (menu
// samping, logo, lonceng, menu profil) sampai tidak ada alamat baru. Halaman bersama (Analitik Pembelajaran, Kepala
// Jurusan, ganti sandi) belum didesain ulang; hanya kerangkanya yang diperiksa.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import pilihKerangka from './pilihKerangka.js';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { getUserPortals } from '../../portals/registry.js';
import { jejakMenu } from '../admin-sekolah/jejakMenu.js';
import { punyaRute } from '../admin-sekolah/kelompokMenu.js';

const LAD = '/dashboard/guru-lad';
const KAJUR = '/dashboard/kepala-jurusan';
const SANDI = '/akun/ganti-password';
const PRESENSI = '/dashboard/presensi-pegawai';
// Halaman bersama yang tidak ada di menu mana pun (subhalaman), ditambah ejaan lain yang diterima router.
const HALAMAN_LAD = [LAD, `${LAD}/profil`, `${LAD}/kelas/3`, `${LAD}/kelas/3/siswa/9`, '/Dashboard/Guru-LAD/Profil/'];
const HALAMAN_BERSAMA = [...HALAMAN_LAD, KAJUR, `${KAJUR}/profil-siswa/detail/4`, SANDI];

const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const akun = (kode) => ({
  role: 'pegawai', accessToken: token, userId: 7, sekolahId: 's-1', daftarPersona: kode.map((k) => ({ kode: k })),
  fiturAktif: ['lad', 'presensi_pegawai'], fiturAktifDiketahui: true,
});

const PERSONA = [
  'kepala_sekolah', 'kepala_jurusan', 'waka_kurikulum', 'guru_bk', 'guru_mapel', 'guru_lad', 'guru_arsip', 'presensi_pegawai',
];
const GABUNGAN = Array.from({ length: 2 ** PERSONA.length - 1 }, (_, i) => PERSONA.filter((_k, n) => (i + 1) & (1 << n)));
const BERKERANGKA = ['kepala_sekolah', 'waka_kurikulum', 'guru_bk', 'guru_mapel', 'guru_arsip'];
const berkerangkaBaru = (kode) => kode.some((k) => BERKERANGKA.includes(k)) || kode.join() === 'presensi_pegawai';

const KERANGKA = {
  kepsek: 'src/layouts/kepala-sekolah/KerangkaKepsek.jsx',
  waka: 'src/layouts/waka-kurikulum/KerangkaWaka.jsx',
  bk: 'src/layouts/guru-bk/KerangkaBk.jsx',
  guru: 'src/layouts/guru-sekolah/KerangkaGuru.jsx',
  presensi: 'src/layouts/guru-sekolah/KerangkaPresensi.jsx',
  pegawai: 'src/layouts/guru-sekolah/KerangkaPegawai.jsx',
};

let m;
before(async () => {
  m = await muatModulUji({ ...KERANGKA, profil: 'src/layouts/full/vertical/header/data.jsx' }, {
    tiruan: {
      'useAksesLad$': 'export default () => ({ boleh: false });',
      'useAksesWaka$': 'export default () => ({ didukung: true, jurusan: true });',
      'useStatusPiket$': 'export default () => ({ data: { sedang_piket: true } });',
      '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
    },
  });
});

const portalDi = (kunci, user, pathname) => {
  globalThis.__uji = { state: { user, customizer: {} }, location: { pathname } };
  return renderDangkal(m[kunci].default, { halaman: 'isi' }).render().props.portal;
};

const daun = (menu) => menu.flatMap((i) => {
  if (i.subheader) return [];
  return i.children ? daun(i.children) : [i];
});

const menuDi = (kunci, user, pathname) => {
  const portal = portalDi(kunci, user, pathname);
  globalThis.__uji = { state: { user, customizer: {} }, location: { pathname } };
  let menu;
  renderDangkal(() => { menu = portal.useMenu(); return null; });
  return { portal, menu };
};

/** Semua alamat yang dapat diklik dari kerangka `kunci`: menu samping, logo, lonceng, dan menu profil. */
const tautanKerangka = (kunci, user, pathname) => {
  const { portal, menu } = menuDi(kunci, user, pathname);
  return [
    ...daun(menu).filter(punyaRute).map((i) => i.href),
    portal.akar,
    ...(portal.Lonceng ? [`${portal.akar}/notifikasi`] : []),
    ...m.profil.profileAdmin.map((p) => p.href),
    ...getUserPortals(user).map((p) => p.path),
  ];
};

describe('akun berkerangka baru tidak jatuh ke kerangka lama', () => {
  it('tiap gabungan portal: semua alamat yang dapat dicapai berkerangka baru', () => {
    const gagal = [];
    for (const kode of GABUNGAN.filter(berkerangkaBaru)) {
      const user = akun(kode);
      // Alamat awal: portal akun ini (tujuan sesudah masuk termasuk di dalamnya) dan halaman bersama.
      const antrean = [...getUserPortals(user).map((p) => p.path), ...HALAMAN_BERSAMA];
      const dilihat = new Set(antrean);
      const diperiksa = new Set();
      while (antrean.length) {
        const jalur = antrean.shift();
        const kunci = pilihKerangka(jalur, user);
        if (!kunci) { gagal.push(`${kode} ${jalur}`); continue; }
        if (diperiksa.has(kunci)) continue;
        diperiksa.add(kunci);
        for (const t of tautanKerangka(kunci, user, jalur)) {
          if (!dilihat.has(t)) { dilihat.add(t); antrean.push(t); }
        }
      }
    }
    assert.deepEqual(gagal, []);
  });

  it('tanpa portal berkerangka baru (kepala jurusan atau Analitik Pembelajaran saja) tidak berubah', () => {
    const kasus = GABUNGAN.filter((kode) => !berkerangkaBaru(kode));
    assert.deepEqual(kasus.map((k) => k.join()).sort(), [
      'guru_lad', 'guru_lad,presensi_pegawai', 'kepala_jurusan', 'kepala_jurusan,guru_lad',
      'kepala_jurusan,guru_lad,presensi_pegawai', 'kepala_jurusan,presensi_pegawai',
    ]);
    for (const kode of kasus) {
      for (const jalur of HALAMAN_BERSAMA) assert.equal(pilihKerangka(jalur, akun(kode)), null, `${kode} ${jalur}`);
    }
  });

  it('peran lain tidak berubah di halaman bersama', () => {
    const peran = [
      { role: 'super admin' }, { role: 'admin kantin' }, { role: 'admin mitra industri' }, { role: 'wali siswa' },
      { role: 'guru mandiri', daftarPersona: [{ kode: 'guru_lad' }] }, {},
    ];
    for (const user of peran) {
      for (const jalur of HALAMAN_BERSAMA) assert.equal(pilihKerangka(jalur, user), null, `${user.role} ${jalur}`);
    }
    assert.equal(pilihKerangka(SANDI, { role: 'admin sekolah' }), 'admin');
    assert.equal(pilihKerangka(LAD, { role: 'admin sekolah' }), null);
  });

  it('urutan kerangka di halaman bersama', () => {
    // [persona, Analitik Pembelajaran, ganti sandi dan Kepala Jurusan]
    const kasus = [
      [['guru_bk'], 'bk', 'bk'],
      [['waka_kurikulum', 'guru_bk'], 'waka', 'waka'],
      [['guru_bk', 'kepala_jurusan', 'guru_lad'], 'bk', 'bk'],
      [['guru_mapel'], 'guru', 'guru'],
      [['guru_arsip'], 'guru', 'guru'],
      // Guru yang merangkap tetap di kerangka guru pada Analitik Pembelajaran (perilaku lama).
      [['guru_mapel', 'guru_bk'], 'guru', 'bk'],
      [['guru_mapel', 'waka_kurikulum'], 'guru', 'waka'],
      [['kepala_sekolah', 'guru_bk'], 'kepsek', 'kepsek'],
      [['kepala_sekolah', 'guru_mapel'], 'kepsek', 'kepsek'],
      [['presensi_pegawai'], 'presensi', 'presensi'],
    ];
    for (const [kode, lad, lain] of kasus) {
      const user = akun(kode);
      for (const jalur of HALAMAN_LAD) assert.equal(pilihKerangka(jalur, user), lad, `${kode} ${jalur}`);
      for (const jalur of [SANDI, KAJUR, `${KAJUR}/profil-siswa/detail/4`]) {
        assert.equal(pilihKerangka(jalur, user), lain, `${kode} ${jalur}`);
      }
    }
  });

  // Nama awalan yang mirip bukan halaman bersama.
  it('alamat yang hanya mirip tidak ikut', () => {
    for (const jalur of [`${LAD}-lain`, `${KAJUR}x`, '/akunlain']) assert.equal(pilihKerangka(jalur, akun(['guru_bk'])), null, jalur);
  });
});

describe('halaman bersama di kerangka BK dan Waka', () => {
  for (const [kunci, persona] of [['bk', 'guru_bk'], ['waka', 'waka_kurikulum']]) {
    const user = akun([persona, 'guru_lad']);

    it(`${kunci}: isinya tampil seperti di kerangka guru, tanpa jejak halaman`, () => {
      const guru = portalDi('guru', akun(['guru_mapel', 'guru_lad']), LAD);
      for (const jalur of HALAMAN_BERSAMA) {
        const portal = portalDi(kunci, user, jalur);
        assert.equal(portal.isiDesain(jalur), guru.isiDesain(jalur), jalur);
        assert.equal(portal.isiDesain(jalur), false, jalur);
        assert.equal(Boolean(portal.kertasPenuh), Boolean(guru.kertasPenuh), jalur);
        assert.equal(portal.tanpaJejak, true, jalur);
        assert.ok(portal.Lonceng, jalur);
      }
    });

    it(`${kunci}: menu yang aktif sesuai halamannya`, () => {
      const { menu } = menuDi(kunci, user, LAD);
      const sorot = (jalur) => jejakMenu(menu, jalur).simpul.map((n) => n.title);
      assert.deepEqual(sorot(LAD), ['Kelas Saya']);
      assert.deepEqual(sorot(`${LAD}/kelas/3/siswa/9`), ['Kelas Saya']);
      assert.deepEqual(sorot(`${LAD}/profil`), ['Profil Laporan']);
      assert.deepEqual(sorot(SANDI), []);
    });
  }
});
