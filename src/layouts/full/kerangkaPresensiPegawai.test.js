// Halaman Presensi dan Unduh selalu berkerangka desain baru: kerangka per akun (termasuk akun rangkap), pengaturan isi yang
// sama dengan kerangka guru, menu (ikon, sorotan), dan permintaan yang dikirim menu.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import pilihKerangka from './pilihKerangka.js';
import { cariNama, muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';
import { jejakMenu } from '../admin-sekolah/jejakMenu.js';
import { kelompokkanMenu } from '../admin-sekolah/kelompokMenu.js';

const PRESENSI = '/dashboard/presensi-pegawai';
const UNDUH = `${PRESENSI}/unduh`;
const HALAMAN = [PRESENSI, `${PRESENSI}/riwayat`, UNDUH, '/Dashboard/Presensi-Pegawai/UNDUH/'];
const token = `x.${btoa(JSON.stringify({ exp: 4_000_000_000 })).replace(/=+$/, '')}.y`;
const akun = (...kode) => ({
  role: 'pegawai', accessToken: token, userId: 7, sekolahId: 's-1', daftarPersona: kode.map((k) => ({ kode: k })),
  fiturAktif: [], fiturAktifDiketahui: true,
});
const KERANGKA = ['KerangkaGuru', 'KerangkaKepsek', 'KerangkaWaka', 'KerangkaBk', 'KerangkaPresensi', 'KerangkaPegawai', 'SidebarLama'];
const kosong = (nama) => `export default function ${nama}() { return null; }`;

// Butir brief 1 sampai 6, dengan akun rangkap.
const KASUS = [
  ['1 guru', 'guru', 'KerangkaGuru', [['guru_mapel'], ['guru_arsip'], ['guru_bk', 'guru_mapel'], ['waka_kurikulum', 'guru_mapel'], ['kepala_sekolah', 'guru_mapel']]],
  ['2 kepala sekolah bukan guru', 'kepsek', 'KerangkaKepsek', [['kepala_sekolah'], ['kepala_sekolah', 'guru_bk'], ['kepala_sekolah', 'waka_kurikulum']]],
  ['3 Waka', 'waka', 'KerangkaWaka', [['waka_kurikulum'], ['waka_kurikulum', 'guru_bk'], ['waka_kurikulum', 'kepala_jurusan', 'guru_lad']]],
  ['4 Guru BK', 'bk', 'KerangkaBk', [['guru_bk'], ['koordinator_bk'], ['guru_bk', 'kepala_jurusan', 'guru_lad']]],
  ['5 hanya presensi', 'presensi', 'KerangkaPresensi', [[]]],
  ['6 sisanya', 'pegawai', 'KerangkaPegawai', [['kepala_jurusan'], ['guru_lad'], ['kepala_jurusan', 'guru_lad']]],
];

describe('kerangka halaman Presensi dan Unduh', () => {
  let FullLayout;
  before(async () => {
    const tiruan = {
      'vertical/header/Header$': kosong('HeaderLama'),
      'horizontal/header/Header$': kosong('HeaderMendatar'),
      'vertical/sidebar/Sidebar$': kosong('SidebarLama'),
      'customizer/Customizer$': kosong('Customizer'),
      'navbar/Navbar$': kosong('Navbar'),
      'useKonteks$': 'export default () => {};',
      'usePemantauPortal$': 'export default () => {};',
      'useGenerasiSesi$': 'export default () => 0;',
      'PenyediaPemilih$': kosong('PenyediaPemilih'),
    };
    KERANGKA.filter((n) => n.startsWith('Kerangka')).forEach((n) => { tiruan[`${n}$`] = kosong(n); });
    ({ tata: { default: FullLayout } } = await muatModulUji({ tata: 'src/layouts/full/FullLayout.jsx' }, { tiruan }));
  });

  for (const [butir, kunci, komponen, daftar] of KASUS) {
    it(`butir ${butir}: ${kunci}`, () => {
      for (const kode of daftar) {
        const user = akun(...kode, 'presensi_pegawai');
        for (const jalur of HALAMAN) {
          assert.equal(pilihKerangka(jalur, user), kunci, `${kode} ${jalur}`);
          globalThis.__uji = { state: { user, customizer: { activeMode: 'light' } }, location: { pathname: jalur } };
          const pohon = renderDangkal(FullLayout).render();
          assert.deepEqual(KERANGKA.filter((n) => cariNama(pohon, n)), [komponen], `${kode} ${jalur}`);
        }
      }
    });
  }

  // Sakelar presensi mati: persona presensi hilang, panel "fitur tidak aktif" tetap tidak di kerangka lama.
  it('tanpa persona presensi (fitur mati) pegawai tetap di kerangka baru', () => {
    for (const [kode, kunci] of [[['guru_bk'], 'bk'], [['waka_kurikulum'], 'waka'], [['kepala_jurusan'], 'pegawai'], [[], 'pegawai']]) {
      assert.equal(pilihKerangka(PRESENSI, akun(...kode)), kunci, kode.join());
    }
  });

  it('di luar tiga alamat dan untuk peran lain tidak berubah', () => {
    const user = akun('kepala_jurusan', 'presensi_pegawai');
    for (const jalur of ['/dashboard/kepala-jurusan', '/dashboard/guru-lad', '/akun/ganti-password', `${PRESENSI}/lain`, `${PRESENSI}-lain`]) {
      assert.equal(pilihKerangka(jalur, user), null, jalur);
    }
    // Analitik Pembelajaran mempertahankan kerangka BK (rinciannya di kerangkaBersama.test.js).
    assert.equal(pilihKerangka('/dashboard/guru-lad', akun('guru_bk', 'presensi_pegawai')), 'bk');
    for (const lain of [{ role: 'super admin' }, { role: 'admin sekolah' }, { role: 'guru mandiri', daftarPersona: [{ kode: 'guru_lad' }] }, {}]) {
      assert.equal(pilihKerangka(PRESENSI, lain), null, lain.role);
    }
  });
});

describe('isi dan menu di kerangka BK, Waka, dan pegawai', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      bk: 'src/layouts/guru-bk/KerangkaBk.jsx',
      waka: 'src/layouts/waka-kurikulum/KerangkaWaka.jsx',
      pegawai: 'src/layouts/guru-sekolah/KerangkaPegawai.jsx',
      guru: 'src/layouts/guru-sekolah/portalGuru.js',
      ikon: 'src/layouts/guru-sekolah/ikonMenu.jsx',
    }, {
      tiruan: {
        'useAksesLad$': 'export default () => ({ boleh: false });',
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      },
    });
  });

  const portalDi = (komponen, pathname) => {
    globalThis.__uji = { location: { pathname } };
    return renderDangkal(komponen, { halaman: 'isi' }).render().props.portal;
  };
  const menuDi = (komponen, user) => {
    const portal = portalDi(komponen, PRESENSI);
    const kueri = [];
    globalThis.__uji = {
      state: { user, customizer: {} }, location: { pathname: PRESENSI },
      useQuery: (o) => { if (o.enabled !== false) kueri.push(o.queryKey[0]); return { data: undefined }; },
    };
    let hasil;
    renderDangkal(() => { hasil = portal.useMenu(); return null; });
    return { hasil, kueri };
  };
  const daun = (menu) => menu.flatMap((i) => {
    if (i.subheader) return [];
    return i.children ? daun(i.children) : [i];
  });

  it('Presensi dan Unduh: latar, jarak, dan tema isi sama dengan kerangka guru', () => {
    const guru = m.guru.PORTAL_GURU;
    for (const komponen of [m.bk.default, m.waka.default, m.pegawai.default]) {
      for (const jalur of HALAMAN) {
        const portal = portalDi(komponen, jalur);
        assert.equal(portal.isiDesain(jalur), guru.isiDesain(jalur), jalur);
        assert.equal(portal.isiDesain(jalur), true, jalur);
        assert.equal(portal.jarakDesain, guru.jarakDesain);
        assert.equal(Boolean(portal.kertasPenuh), guru.kertasPenuh);
        assert.equal(portal.tanpaJejak, true);
      }
    }
  });

  it('halaman portal BK dan Waka memakai jarak dan penyaring isinya sendiri', () => {
    for (const [komponen, akar] of [[m.bk.default, '/dashboard/guru-bk'], [m.waka.default, '/dashboard/waka-kurikulum']]) {
      const portal = portalDi(komponen, akar);
      assert.ok(portal.jarakDesain, akar);
      assert.equal(portal.isiDesain(akar), true);
      assert.equal(portal.isiDesain(PRESENSI), false);
    }
  });

  for (const [nama, kunci, kode] of [['BK', 'bk', 'guru_bk'], ['Waka', 'waka', 'waka_kurikulum'], ['pegawai', 'pegawai', 'kepala_jurusan']]) {
    it(`menu ${nama}: ikon rancangan guru dan sorotan Presensi serta Unduh`, () => {
      const { hasil } = menuDi(m[kunci].default, akun(kode, 'presensi_pegawai'));
      const butir = (href) => daun(hasil).filter((i) => i.href === href);
      assert.equal(butir(PRESENSI).length, 1);
      assert.equal(butir(UNDUH).length, 1);
      assert.equal(butir(PRESENSI)[0].icon, m.ikon.IkonPresensiHariIni);
      assert.equal(butir(UNDUH)[0].icon, m.ikon.IkonUnduh);
      const sorot = (jalur) => jejakMenu(hasil, jalur).simpul.map((n) => n.title);
      assert.deepEqual(sorot(PRESENSI), ['Presensi']);
      assert.deepEqual(sorot(`${PRESENSI}/riwayat`), ['Presensi']);
      assert.deepEqual(sorot(UNDUH), ['Unduh']);
    });
  }

  it('menu pegawai: Presensi dan Unduh di atas, portal lain di bawahnya, hanya butir berhalaman', () => {
    const { hasil, kueri } = menuDi(m.pegawai.default, akun('kepala_jurusan', 'guru_lad', 'presensi_pegawai'));
    const grup = kelompokkanMenu(hasil);
    assert.equal(grup[0].label, 'Presensi Pegawai');
    assert.deepEqual(grup[0].items.map((i) => i.title), ['Presensi', 'Unduh']);
    const href = daun(hasil).map((i) => i.href);
    assert.ok(href.some((h) => h.startsWith('/dashboard/kepala-jurusan')));
    assert.ok(href.includes('/dashboard/guru-lad'));
    assert.ok(href.every((h) => h && h !== '#'));
    // Menu sendiri tidak meminta data (probe LAD ditiru di uji ini).
    assert.deepEqual(kueri, []);
  });

  it('menu pegawai tanpa persona presensi: hanya portal yang dipegang', () => {
    const { hasil } = menuDi(m.pegawai.default, akun('kepala_jurusan'));
    assert.ok(daun(hasil).every((i) => i.href.startsWith('/dashboard/kepala-jurusan')));
  });
});
