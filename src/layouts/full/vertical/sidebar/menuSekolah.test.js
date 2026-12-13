// Menu sidebar menurut data sekolah di sesi: Kehadiran Pegawai (kepala sekolah) dan Pengaturan Presensi Pegawai (admin
// sekolah) hanya tampil bila `fiturAktif` memuat presensi_pegawai, dan subjudul kepala mengikuti bentuk pendidikan.
// Berkas menu yang dipakai adalah berkas NYATA (dibundel dengan ikon tiruan), jadi uji ikut gagal bila tanda di menu hilang.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { muatModulUji, renderDangkal } from '../../../../utils/ujiKomponen.js';
import { fiturAktifUntukMenu } from '../../../../utils/sekolahSesi.js';
import {
  saringMenuFiturAktif, susunMenuPortal, susunMenuSekolah, terapkanLabelJabatanKepala,
} from './menuSekolah.js';

let kepala;
let admin;
let guru;
let usr;
before(async () => {
  const m = await muatModulUji({
    usr: 'src/store/apps/user/userSlice.js',
    kepala: 'src/layouts/full/vertical/sidebar/MenuItemsKepalaSekolah.jsx',
    admin: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
    guru: 'src/layouts/full/vertical/sidebar/MenuItemsGuruSekolah.jsx',
  });
  kepala = m.kepala.default;
  admin = m.admin.default;
  guru = m.guru.default;
  usr = m.usr;
});

/** Semua judul dan subjudul menu, termasuk anak, berurutan. */
const judulSemua = (menu) => menu.flatMap((item) => [
  item.title ?? item.subheader,
  ...(Array.isArray(item.children) ? judulSemua(item.children) : []),
]).filter(Boolean);

const JUDUL_KEPALA = ['Ringkasan', 'Kehadiran Murid', 'Murid Perlu Perhatian', 'Kinerja Guru', 'Kehadiran Pegawai', 'Laporan Bulanan', 'Laporan Kalender', 'PMB', 'Bantuan dan Sumber Data'];
const FITUR_NYALA = ['lad', 'presensi_pegawai'];
const FITUR_MATI = ['lad'];

describe('menu kepala sekolah menurut fiturAktif', () => {
  const judul = (fitur) => judulSemua(susunMenuSekolah(kepala, { fiturAktif: fitur })).filter((j) => !j.startsWith('Dashboard'));

  it('fitur nyala: kesembilan menu tampil berurutan, Kinerja Guru sesudah Murid Perlu Perhatian dan sebelum Kehadiran Pegawai (kontrol positif)', () => {
    assert.deepEqual(judul(FITUR_NYALA), JUDUL_KEPALA);
    assert.deepEqual(judul(['presensi_pegawai']), JUDUL_KEPALA);
  });

  it('fitur mati: Kehadiran Pegawai hilang dan menu lain tetap berurutan', () => {
    assert.deepEqual(judul(FITUR_MATI), JUDUL_KEPALA.filter((j) => j !== 'Kehadiran Pegawai'));
    assert.deepEqual(judul(FITUR_MATI), ['Ringkasan', 'Kehadiran Murid', 'Murid Perlu Perhatian', 'Kinerja Guru', 'Laporan Bulanan', 'Laporan Kalender', 'PMB', 'Bantuan dan Sumber Data']);
  });

  it('Kinerja Guru tetap tampil pada fitur nyala maupun mati, tidak bergantung pada fitur apa pun, dengan tujuan yang sama', () => {
    [FITUR_NYALA, FITUR_MATI, [], null, undefined].forEach((fitur) => {
      const item = susunMenuSekolah(kepala, { fiturAktif: fitur }).find((i) => i.title === 'Kinerja Guru');
      assert.ok(item, `Kinerja Guru hilang untuk ${JSON.stringify(fitur)}`);
      assert.equal(item.href, '/dashboard/kepala-sekolah/kinerja-guru');
    });
    assert.equal(kepala.find((i) => i.title === 'Kinerja Guru').requiredFiturAktif, undefined);
  });

  it('label madrasah tidak mengubah urutan atau butir menu; hanya subjudul', () => {
    const menu = susunMenuSekolah(kepala, { fiturAktif: FITUR_NYALA, labelJabatan: 'Kepala Madrasah' });
    assert.equal(menu[0].subheader, 'Dashboard Kepala Madrasah');
    assert.deepEqual(judulSemua(menu).filter((j) => !j.startsWith('Dashboard')), JUDUL_KEPALA);
  });

  it('fitur kosong, null, undefined, atau bukan larik dianggap mati', () => {
    [[], null, undefined, 'presensi_pegawai', {}, 0].forEach((nilai) => {
      assert.deepEqual(judul(nilai), JUDUL_KEPALA.filter((j) => j !== 'Kehadiran Pegawai'), String(nilai));
    });
  });

  it('tanda ada pada berkas menu nyata: hanya Kehadiran Pegawai yang bergantung pada fitur', () => {
    const bertanda = kepala.filter((item) => item.requiredFiturAktif).map((item) => [item.title, item.requiredFiturAktif]);
    assert.deepEqual(bertanda, [['Kehadiran Pegawai', 'presensi_pegawai']]);
  });

  it('rute tetap sama: tujuan Kehadiran Pegawai tidak berubah dan menu lain tidak ikut hilang', () => {
    const tampil = susunMenuSekolah(kepala, { fiturAktif: FITUR_NYALA });
    assert.equal(tampil.find((i) => i.title === 'Kehadiran Pegawai').href, '/dashboard/kepala-sekolah/kehadiran-pegawai');
    assert.equal(susunMenuSekolah(kepala, { fiturAktif: FITUR_MATI }).length, kepala.length - 1);
  });
});

describe('menu menurut tiga keadaan larik fitur di sesi (reducer asli): berisi, kosong eksplisit, tidak diketahui', () => {
  const TOKEN = `x.${Buffer.from(JSON.stringify({ userId: 3, exp: 4102444800 })).toString('base64url')}.y`;
  const menuDari = (menu, state) => judulSemua(susunMenuSekolah(menu, { fiturAktif: fiturAktifUntukMenu(state.user) }));
  const sesiDari = (...aksi) => {
    let state = usr.default(undefined, { type: '@@init' });
    [usr.setUser({ name: 'U', role: 'admin sekolah', userId: 3, accessToken: TOKEN, sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' }), ...aksi]
      .forEach((a) => { state = usr.default(state, a); });
    return { user: state };
  };
  const dengan = (fiturAktif) => ({ ...SEKOLAH_UJI, ...(fiturAktif === undefined ? {} : { fiturAktif }) });
  const SEKOLAH_UJI = { sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs' };
  const masuk = (fiturAktif) => ({
    user: usr.default(undefined, usr.setUser({ name: 'U', role: 'admin sekolah', userId: 3, accessToken: TOKEN, ...dengan(fiturAktif) })),
  });

  it('berisi presensi_pegawai: item presensi tampil di menu admin dan kepala', () => {
    const state = masuk(['lad', 'presensi_pegawai']);
    assert.ok(menuDari(admin, state).includes('Pengaturan Presensi Pegawai'));
    assert.ok(menuDari(kepala, state).includes('Kehadiran Pegawai'));
  });

  it('larik kosong eksplisit: item presensi tersembunyi', () => {
    const state = masuk([]);
    assert.ok(!menuDari(admin, state).includes('Pengaturan Presensi Pegawai'));
    assert.ok(!menuDari(kepala, state).includes('Kehadiran Pegawai'));
  });

  it('tidak diketahui (login tanpa bidang, null, bukan larik): sama dengan server lama, item presensi tersembunyi dan menu lain utuh', () => {
    [undefined, null, 'presensi_pegawai'].forEach((nilai) => {
      const state = masuk(nilai);
      assert.equal(fiturAktifUntukMenu(state.user), null, `penyusun menu menerima null untuk ${String(nilai)}`);
      assert.ok(!menuDari(admin, state).includes('Pengaturan Presensi Pegawai'));
      assert.deepEqual(menuDari(guru, state), judulSemua(guru), 'menu tanpa tanda tidak berubah');
    });
  });

  it('konteks parsial sesudah larik diketahui tidak menghapusnya; konteks berlarik mengubah tidak diketahui menjadi diketahui', () => {
    let state = sesiDari();
    assert.ok(!menuDari(admin, state).includes('Pengaturan Presensi Pegawai'));
    state = { user: usr.default(state.user, usr.setKonteks({ sekolahNama: 'MTs Contoh', fiturAktif: ['presensi_pegawai'] })) };
    assert.ok(menuDari(admin, state).includes('Pengaturan Presensi Pegawai'));
    state = { user: usr.default(state.user, usr.setKonteks({ sekolahNama: 'MTs Contoh' })) };
    assert.ok(menuDari(admin, state).includes('Pengaturan Presensi Pegawai'), 'bidang yang tidak ada dibiarkan');
  });
});

describe('SidebarItems ASLI (render dangkal): penanda tidak diketahui + larik non-kosong tidak memunculkan item bertanda fitur', () => {
  let mod;
  before(async () => {
    mod = await muatModulUji({
      sidebar: 'src/layouts/full/vertical/sidebar/SidebarItems.jsx',
      usr: 'src/store/apps/user/userSlice.js',
      persistensi: 'src/store/persistensi.js',
    }, {
      tiruan: {
        '^react-router$': 'export const useLocation = () => globalThis.__uji.location;',
        '(^|/)DaftarMenuSidebar$': 'export default function DaftarMenuSidebar() { return null; }',
        'useAksesLad$': 'export default () => ({ boleh: false });',
        'useStatusWhatsapp$': 'export default () => ({ fiturNonaktif: false });',
        '(^|/)axiosInstance(\\.js)?$': 'export default { get: async () => ({ data: {} }) };',
      },
    });
  });

  const TOKEN = `x.${Buffer.from(JSON.stringify({ userId: 3, exp: 4102444800 })).toString('base64url')}.y`;
  const masuk = (fiturAktif) => mod.usr.default(undefined, mod.usr.setUser({
    name: 'U', role: 'admin sekolah', userId: 3, accessToken: TOKEN, sekolahNama: 'MTs Contoh', bentukPendidikan: 'MTs', fiturAktif,
  }));
  /** Keadaan sesudah muat ulang: transform persistensi ASLI (arah baca) atas snapshot yang hanya berisi bidang tersimpan. */
  const dimuatUlang = (user) => {
    const snapshot = Object.fromEntries(mod.persistensi.BIDANG_USER_DISIMPAN.filter((k) => k in user).map((k) => [k, user[k]]));
    return mod.persistensi.transformSesi.out(snapshot, 'user');
  };
  const judulMenu = (user) => {
    globalThis.__uji = {
      state: { user, customizer: { isCollapse: false, isSidebarHover: false } },
      location: { pathname: '/dashboard/admin-sekolah', search: '' },
      dispatch: () => {},
      useQuery: () => ({ data: undefined }),
    };
    const hasil = renderDangkal(mod.sidebar.default).render();
    return judulSemua(hasil.props.menuItems);
  };

  it('keadaan diketahui dalam sesi: larik berisi presensi menampilkan item; [] eksplisit menyembunyikan', () => {
    assert.ok(judulMenu(masuk(['presensi_pegawai'])).includes('Pengaturan Presensi Pegawai'));
    assert.ok(!judulMenu(masuk([])).includes('Pengaturan Presensi Pegawai'));
  });

  it('muat ulang (penanda false) dengan larik BERISI presensi: item bertanda tersembunyi sampai konteks tiba, lalu tampil', () => {
    const sesudahMuat = dimuatUlang(masuk(['presensi_pegawai']));
    assert.equal(sesudahMuat.fiturAktifDiketahui, false);
    assert.deepEqual(sesudahMuat.fiturAktif, ['presensi_pegawai']);
    const judul = judulMenu(sesudahMuat);
    assert.ok(!judul.includes('Pengaturan Presensi Pegawai'), 'larik non-kosong tetapi tidak diketahui');
    assert.ok(judul.includes('Kategori Pegawai'), 'item lain utuh');
    const sesudahKonteks = mod.usr.default(sesudahMuat, mod.usr.setKonteks({ sekolahNama: 'MTs Contoh', fiturAktif: ['presensi_pegawai'] }));
    assert.ok(judulMenu(sesudahKonteks).includes('Pengaturan Presensi Pegawai'));
  });

  it('login parsial (tanpa larik) dan penanda false dengan larik non-kosong menghasilkan menu yang sama', () => {
    assert.deepEqual(judulMenu(masuk(undefined)), judulMenu(dimuatUlang(masuk(['presensi_pegawai']))));
  });
});

describe('menu admin sekolah menurut fiturAktif', () => {
  const cari = (menu, judul) => judulSemua(menu).includes(judul);

  it('fitur nyala: Pengaturan Presensi Pegawai tampil (kontrol positif)', () => {
    assert.equal(cari(susunMenuSekolah(admin, { fiturAktif: FITUR_NYALA }), 'Pengaturan Presensi Pegawai'), true);
  });

  it('fitur mati: Pengaturan Presensi Pegawai hilang, tetangganya di grup pegawai tetap ada', () => {
    const menu = susunMenuSekolah(admin, { fiturAktif: FITUR_MATI });
    assert.equal(cari(menu, 'Pengaturan Presensi Pegawai'), false);
    assert.equal(cari(menu, 'Kategori Pegawai'), true);
    assert.equal(cari(menu, 'Pegawai Nonaktif'), true);
    const sebelum = judulSemua(admin).filter((j) => j !== 'Pengaturan Presensi Pegawai');
    assert.deepEqual(judulSemua(menu), sebelum, 'hanya satu item yang berkurang');
  });

  it('fitur null atau kosong dianggap mati', () => {
    [null, undefined, []].forEach((nilai) => {
      assert.equal(cari(susunMenuSekolah(admin, { fiturAktif: nilai }), 'Pengaturan Presensi Pegawai'), false);
    });
  });

  it('menu sumber tidak diubah (data modul dipakai bersama)', () => {
    const sebelum = JSON.stringify(judulSemua(admin));
    susunMenuSekolah(admin, { fiturAktif: FITUR_MATI });
    assert.equal(JSON.stringify(judulSemua(admin)), sebelum);
  });
});

describe('portal lain tidak terpengaruh', () => {
  it('menu tanpa tanda dikembalikan utuh, apa pun fiturnya', () => {
    [FITUR_NYALA, FITUR_MATI, null].forEach((fitur) => {
      assert.deepEqual(judulSemua(susunMenuSekolah(guru, { fiturAktif: fitur })), judulSemua(guru));
    });
  });
});

describe('subjudul jabatan kepala', () => {
  const subjudul = (labelJabatan) => susunMenuSekolah(kepala, { fiturAktif: FITUR_NYALA, labelJabatan })[0].subheader;

  it('Kepala Madrasah untuk madrasah dan Kepala Sekolah selain itu', () => {
    assert.equal(subjudul('Kepala Madrasah'), 'Dashboard Kepala Madrasah');
    assert.equal(subjudul('Kepala Sekolah'), 'Dashboard Kepala Sekolah');
    assert.equal(subjudul(undefined), 'Dashboard Kepala Sekolah');
  });

  it('hanya subjudul bertanda yang berubah; subjudul portal lain tetap', () => {
    const lain = [{ navlabel: true, subheader: 'Dashboard Kepala Jurusan' }, { navlabel: true, subheader: 'Kepala Sekolah', jabatanKepala: false }];
    assert.deepEqual(terapkanLabelJabatanKepala(lain, 'Kepala Madrasah'), lain);
  });

  it('subjudul pada berkas menu nyata bertanda jabatanKepala dan tidak diubah di sumbernya', () => {
    assert.equal(kepala[0].jabatanKepala, true);
    assert.equal(kepala[0].subheader, 'Dashboard Kepala Sekolah');
    subjudul('Kepala Madrasah');
    assert.equal(kepala[0].subheader, 'Dashboard Kepala Sekolah');
  });
});

describe('saringMenuFiturAktif', () => {
  const menu = [
    { id: 'a', title: 'A' },
    { id: 'b', title: 'B', requiredFiturAktif: 'x' },
    { id: 'g', title: 'Grup', children: [{ id: 'g1', title: 'G1', requiredFiturAktif: 'x' }, { id: 'g2', title: 'G2' }] },
    { id: 'k', title: 'Grup kosong', children: [{ id: 'k1', title: 'K1', requiredFiturAktif: 'x' }] },
  ];

  it('menyaring item bertanda, anak bertanda, dan induk yang anaknya habis', () => {
    assert.deepEqual(judulSemua(saringMenuFiturAktif(menu, ['x'])), ['A', 'B', 'Grup', 'G1', 'G2', 'Grup kosong', 'K1']);
    assert.deepEqual(judulSemua(saringMenuFiturAktif(menu, [])), ['A', 'Grup', 'G2']);
  });

  it('bukan larik menghasilkan larik kosong dan tidak melempar', () => {
    [null, undefined, 'x', {}].forEach((nilai) => assert.deepEqual(saringMenuFiturAktif(nilai, ['x']), []));
  });
});

describe('saringMenuFiturAktif: tiga tingkat dan rujukan', () => {
  const tetap = { id: 't', title: 'Tetap' };
  const presensi = { id: 'p', title: 'Presensi', requiredFiturAktif: 'presensi_pegawai' };
  const tigaTingkat = () => [{ id: 'luar', title: 'Luar', children: [{ id: 'dalam', title: 'Dalam', children: [tetap, presensi] }] }];

  it('Luar > Dalam > [Tetap, Presensi bertanda]: cucu bertanda tersaring walau Luar hanya punya satu anak', () => {
    const hasil = saringMenuFiturAktif(tigaTingkat(), []);
    assert.deepEqual(judulSemua(hasil), ['Luar', 'Dalam', 'Tetap']);
    assert.equal(hasil[0].children[0].children.length, 1);
  });

  it('kontrol positif: fitur nyala mempertahankan ketiganya, dan objek asli dipakai ulang bila tak ada yang berubah', () => {
    const asli = tigaTingkat();
    const hasil = saringMenuFiturAktif(asli, ['presensi_pegawai']);
    assert.deepEqual(judulSemua(hasil), ['Luar', 'Dalam', 'Tetap', 'Presensi']);
    assert.equal(hasil[0], asli[0], 'rujukan sama saat tidak ada yang berubah');
  });

  it('perubahan di tingkat bawah mengganti objek seluruh rantai induknya, tidak mengubah sumber', () => {
    const asli = tigaTingkat();
    const hasil = saringMenuFiturAktif(asli, []);
    assert.notEqual(hasil[0], asli[0]);
    assert.notEqual(hasil[0].children[0], asli[0].children[0]);
    assert.equal(asli[0].children[0].children.length, 2, 'sumber utuh');
  });
});

describe('susunMenuPortal: hasil akhir untuk sidebar', () => {
  const WA = { id: 'wa', title: 'Login WhatsApp', href: '/dashboard/admin-sekolah/whatsapp' };
  const JURUSAN = { id: 'j', title: 'Jurusan', href: '/dashboard/admin-sekolah/jurusan', requiredFitur: 'jurusan_kompetensi' };
  const PRES = { id: 'p', title: 'Pengaturan Presensi Pegawai', href: '/x', requiredFiturAktif: 'presensi_pegawai' };
  const BIASA = { id: 'b', title: 'Beranda', href: '/b' };
  const menu = [BIASA, WA, JURUSAN, { id: 'g', title: 'Pegawai', children: [BIASA, PRES] }];
  const opsi = (lebih = {}) => ({ fiturEnabledMap: {}, whatsappNonaktif: false, fiturAktif: ['presensi_pegawai'], labelJabatan: 'Kepala Sekolah', ...lebih });

  it('admin sekolah: penyaringan WhatsApp, fitur jurusan, dan presensi benar-benar diteruskan', () => {
    assert.deepEqual(judulSemua(susunMenuPortal('admin-sekolah', menu, opsi({ whatsappNonaktif: true, fiturAktif: [] }))), ['Beranda', 'Pegawai', 'Beranda']);
    assert.deepEqual(
      judulSemua(susunMenuPortal('admin-sekolah', menu, opsi({ fiturEnabledMap: { jurusan_kompetensi: true } }))),
      ['Beranda', 'Login WhatsApp', 'Jurusan', 'Pegawai', 'Beranda', 'Pengaturan Presensi Pegawai'],
    );
  });

  it('admin sekolah: tiap penyaring berdiri sendiri (kontrol silang)', () => {
    assert.ok(!judulSemua(susunMenuPortal('admin-sekolah', menu, opsi({ whatsappNonaktif: true }))).includes('Login WhatsApp'));
    assert.ok(judulSemua(susunMenuPortal('admin-sekolah', menu, opsi({ whatsappNonaktif: false }))).includes('Login WhatsApp'));
    assert.ok(!judulSemua(susunMenuPortal('admin-sekolah', menu, opsi({ fiturAktif: [] }))).includes('Pengaturan Presensi Pegawai'));
    assert.ok(!judulSemua(susunMenuPortal('admin-sekolah', menu, opsi())).includes('Jurusan'), 'fitur jurusan mati');
  });

  it('portal lain: tidak memakai penyaring admin (WhatsApp tetap), tetapi tetap menurut fitur aktif', () => {
    const hasil = judulSemua(susunMenuPortal('guru', menu, opsi({ whatsappNonaktif: true, fiturAktif: [] })));
    assert.ok(hasil.includes('Login WhatsApp'));
    assert.ok(hasil.includes('Jurusan'));
    assert.ok(!hasil.includes('Pengaturan Presensi Pegawai'));
  });

  it('subjudul kepala mengikuti label, dan menu kosong atau bukan larik aman', () => {
    const kepalaMenu = [{ navlabel: true, subheader: 'Dashboard Kepala Sekolah', jabatanKepala: true }];
    assert.equal(susunMenuPortal('kepala-sekolah', kepalaMenu, opsi({ labelJabatan: 'Kepala Madrasah' }))[0].subheader, 'Dashboard Kepala Madrasah');
    assert.deepEqual(susunMenuPortal('guru', [], opsi()), []);
    assert.deepEqual(susunMenuPortal('admin-sekolah', undefined, opsi()), []);
  });
});

describe('sambungan ke SidebarItems', () => {
  const sumber = readFileSync(fileURLToPath(new URL('./SidebarItems.jsx', import.meta.url)), 'utf8');
  const sumberMenu = readFileSync(fileURLToPath(new URL('./menuSekolah.js', import.meta.url)), 'utf8');

  it('menu SETIAP portal diteruskan dari susunMenuPortal (return, bukan sekadar dipanggil)', () => {
    assert.match(sumber, /from '\.\/menuSekolah'/);
    assert.match(sumber, /fiturAktif: fiturAktifUntukMenu\(user\),/);
    assert.doesNotMatch(sumber, /fiturAktif: user\?\.fiturAktif/, 'larik mentah tidak boleh masuk menu tanpa memeriksa diketahui-tidaknya');
    assert.match(sumber, /labelJabatan: labelJabatanKepala\(user\?\.bentukPendidikan\)/);
    assert.match(sumber, /getUserPortals\(user\)\.flatMap\(\(portal\) => \(\s*susunMenuPortal\(portal\.key, MENU_BY_PORTAL\[portal\.key\] \|\| \[\], opsiMenu\)\s*\)\);/);
    assert.equal(sumber.match(/susunMenuPortal\(/g).length, 1);
    assert.match(sumber, /fiturEnabledMap,\s*whatsappNonaktif,/);
  });

  it('cabang admin di susunMenuPortal mengembalikan hasil penyaringan (return), tidak membuangnya', () => {
    assert.match(sumberMenu, /return susunMenuSekolah\(susunMenuAdminSekolah\(menu, \{ fiturEnabledMap, whatsappNonaktif \}\), dataSekolah\);/);
    assert.match(sumberMenu, /return susunMenuSekolah\(menu, dataSekolah\);/);
  });

  it('tidak menambah panggilan jaringan: tidak ada kueri atau permintaan baru untuk data sekolah', () => {
    assert.equal((sumber.match(/useQuery\(/g) ?? []).length, 1, 'hanya kueri fitur jurusan yang sudah ada');
    assert.doesNotMatch(sumber, /api\/v1\/konteks/);
  });
});
