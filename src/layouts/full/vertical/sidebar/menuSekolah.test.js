// Menu sidebar menurut data sekolah di sesi: Kehadiran Pegawai (kepala sekolah) dan Pengaturan Presensi Pegawai (admin
// sekolah) hanya tampil bila `fiturAktif` memuat presensi_pegawai, dan subjudul kepala mengikuti bentuk pendidikan.
// Berkas menu yang dipakai adalah berkas NYATA (dibundel dengan ikon tiruan), jadi uji ikut gagal bila tanda di menu hilang.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { muatModulUji } from '../../../../utils/ujiKomponen.js';
import { saringMenuFiturAktif, susunMenuSekolah, terapkanLabelJabatanKepala } from './menuSekolah.js';

let kepala;
let admin;
let guru;
before(async () => {
  const m = await muatModulUji({
    kepala: 'src/layouts/full/vertical/sidebar/MenuItemsKepalaSekolah.jsx',
    admin: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
    guru: 'src/layouts/full/vertical/sidebar/MenuItemsGuruSekolah.jsx',
  });
  kepala = m.kepala.default;
  admin = m.admin.default;
  guru = m.guru.default;
});

/** Semua judul dan subjudul menu, termasuk anak, berurutan. */
const judulSemua = (menu) => menu.flatMap((item) => [
  item.title ?? item.subheader,
  ...(Array.isArray(item.children) ? judulSemua(item.children) : []),
]).filter(Boolean);

const JUDUL_KEPALA = ['Ringkasan', 'Kehadiran Murid', 'Murid Perlu Perhatian', 'Kehadiran Pegawai', 'PMB', 'Bantuan dan Sumber Data'];
const FITUR_NYALA = ['lad', 'presensi_pegawai'];
const FITUR_MATI = ['lad'];

describe('menu kepala sekolah menurut fiturAktif', () => {
  const judul = (fitur) => judulSemua(susunMenuSekolah(kepala, { fiturAktif: fitur })).filter((j) => !j.startsWith('Dashboard'));

  it('fitur nyala: keenam menu tampil berurutan (kontrol positif)', () => {
    assert.deepEqual(judul(FITUR_NYALA), JUDUL_KEPALA);
    assert.deepEqual(judul(['presensi_pegawai']), JUDUL_KEPALA);
  });

  it('fitur mati: Kehadiran Pegawai hilang dan menu lain tetap berurutan', () => {
    assert.deepEqual(judul(FITUR_MATI), JUDUL_KEPALA.filter((j) => j !== 'Kehadiran Pegawai'));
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

describe('sambungan ke SidebarItems', () => {
  const sumber = readFileSync(fileURLToPath(new URL('./SidebarItems.jsx', import.meta.url)), 'utf8');

  it('menu SETIAP portal disusun lewat susunMenuSekolah dengan fiturAktif dan label jabatan dari sesi', () => {
    assert.match(sumber, /from '\.\/menuSekolah'/);
    assert.match(sumber, /fiturAktif: user\?\.fiturAktif/);
    assert.match(sumber, /labelJabatan: labelJabatanKepala\(user\?\.bentukPendidikan\)/);
    assert.equal(sumber.match(/susunMenuSekolah\(/g).length, 2, 'cabang admin sekolah dan cabang portal lain');
    assert.match(sumber, /return susunMenuSekolah\(menu, dataSekolah\);/);
  });

  it('tidak menambah panggilan jaringan: tidak ada kueri atau permintaan baru untuk data sekolah', () => {
    assert.equal((sumber.match(/useQuery\(/g) ?? []).length, 1, 'hanya kueri fitur jurusan yang sudah ada');
    assert.doesNotMatch(sumber, /api\/v1\/konteks/);
  });
});
