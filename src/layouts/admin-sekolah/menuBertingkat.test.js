// Susunan menu admin (14 Des 2026): setiap halaman tepat sekali dengan alamat lama, menu tanpa halaman tersembunyi,
// gerbang fitur, pencarian, jejak halaman, akordeon, dan hitungan yang naik ke induk.
import { readFileSync } from 'node:fs';
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cariSemua, muatModulUji, renderDangkal, teksPohon } from '../../utils/ujiKomponen.js';
import { susunMenuPortal } from '../full/vertical/sidebar/menuSekolah.js';
import { HREF_MENU_WHATSAPP } from '../full/vertical/sidebar/menuWhatsapp.js';
import { kelompokkanMenu } from './kelompokMenu.js';
import { alihBuka, jejakMenu, jejakSimpul, jumlahSimpul } from './jejakMenu.js';
import { menuDatar } from './pencarian.js';

const AKAR = '/dashboard/admin-sekolah';
// Ke-76 alamat yang ada di menu sebelum disusun ulang (disalin dari berkas menu lama), ditambah Pengumuman, Sesi Mengajar, Guru piket, Guru pengganti, Beban mengajar, dan Salin nilai SAS.
const ALAMAT = [
  '', 'identitas-sekolah', 'absensi-siswa', 'absensi', 'siswa', 'siswa/nonaktif', 'wali-siswa', 'alumni', 'generate-student-card',
  'pengaturan-jam', 'status-kehadiran', 'perizinan-pegawai', 'perizinan-siswa', 'pegawai/guru', 'pegawai/staf', 'pegawai/nonaktif',
  'pegawai/perlu-pengganti', 'kategori-pegawai', 'presensi-pegawai', 'prestasi-institusi', 'prestasi-siswa', 'ekskul',
  'anggota-ekskul', 'ekskul/rekap', 'kelas', 'wali-kelas', 'tingkat', 'jurusan', 'mata-pelajaran', 'guru-mapel', 'jadwal-mapel',
  'jadwal-ekskul', 'hari', 'waktu', 'kategori-waktu', 'whatsapp', 'wa-template', 'kategori-template', 'notifikasi-template',
  'kantin', 'kantin/dompet', 'kantin/transaksi', 'kantin/pencairan', 'user-admin', 'user-guru', 'user-staf', 'user-siswa',
  'user-wali-siswa', 'persona-penugasan', 'admin-kantin', 'download/data-siswa-kelas', 'download/data-wali-siswa', 'rekap-absensi',
  'agenda-akademik', 'laporan-kalender', 'tahun-ajaran', 'semester-ajaran', 'ppdb-overview', 'ppdb-period', 'ppdb-gelombang',
  'ppdb-jalur', 'ppdb-jalur-gelombang', 'ppdb-tahapan', 'ppdb-jadwal-tahapan', 'ppdb-panitia', 'ppdb-test-component',
  'ppdb-persyaratan-tes', 'ppdb-pendaftar', 'ppdb-berkas', 'ppdb-sesi-jadwal', 'ppdb-room', 'ppdb-sesi-room', 'ppdb-proctors',
  'ppdb-peserta-tes', 'ppdb-nilai', 'ppdb-input-nilai', 'pengumuman', 'sesi',
  'guru-piket', 'guru-pengganti', 'beban-mengajar', 'salin-sas',
].map((ekor) => (ekor ? `${AKAR}/${ekor}` : AKAR));

const SEMUA_NYALA = { fiturEnabledMap: { jurusan_kompetensi: true }, whatsappNonaktif: false, fiturAktif: ['presensi_pegawai', 'lad', 'kantin'] };

let asli;
let mod;
before(async () => {
  mod = await muatModulUji({
    data: 'src/layouts/full/vertical/sidebar/MenuItemsAdminSekolah.jsx',
    jejak: 'src/layouts/admin-sekolah/JejakHalaman.jsx',
  });
  asli = mod.data.default;
});

const tampil = (opsi = SEMUA_NYALA) => susunMenuPortal('admin-sekolah', asli, opsi);
const rata = (menu) => menu.flatMap((i) => (i.subheader ? [] : [i, ...rata(i.children ?? [])]));
const halaman = (menu) => rata(menu).filter((i) => !i.children);
const alamat = (menu) => halaman(menu).map((i) => i.href);
const judul = (menu) => rata(menu).map((i) => i.title);
const cari = (menu, nama) => rata(menu).find((i) => i.title === nama);
const kedalaman = (menu) => Math.max(0, ...menu.filter((i) => !i.subheader).map((i) => 1 + (i.children ? kedalaman(i.children) : 0)));

describe('susunan yang disetujui', () => {
  it('79 halaman masing-masing tampil tepat sekali dengan alamat lama; tiga halaman WhatsApp tanpa menu', () => {
    assert.equal(ALAMAT.length, 82);
    const tanpaWa = ALAMAT.filter((href) => !HREF_MENU_WHATSAPP.has(href));
    assert.equal(tanpaWa.length, 79);
    assert.deepEqual(alamat(tampil()).toSorted(), tanpaWa.toSorted());
  });

  it('setiap alamat menu punya rute admin', () => {
    const router = readFileSync(new URL('../../routes/Router.jsx', import.meta.url), 'utf8');
    const awal = router.indexOf("path: 'dashboard/admin-sekolah'");
    const blok = router.slice(awal, router.indexOf("path: 'dashboard/super-admin'", awal));
    // Rute jurusan bersarang dengan anak berjalur kosong.
    for (const href of ALAMAT.slice(1)) {
      const ekor = href.slice(AKAR.length + 1);
      assert.ok(new RegExp(`path: '${ekor}'`, 'i').test(blok), ekor);
    }
  });

  it('paling banyak tiga tingkat; anak tiap induk sesuai susunan', () => {
    const menu = tampil();
    assert.equal(kedalaman(menu), 3);
    const anak = (nama) => cari(menu, nama).children.map((i) => i.title);
    assert.deepEqual(anak('Perizinan'), ['Izin murid', 'Izin pegawai']);
    assert.deepEqual(anak('Murid'), ['Daftar murid', 'Wali murid', 'Murid tidak di sekolah', 'Alumni', 'Kartu pelajar']);
    assert.deepEqual(anak('Kalender akademik'), ['Agenda', 'Laporan kalender', 'Tahun ajaran', 'Semester']);
    assert.deepEqual(anak('Keuangan'), ['Unit kantin', 'Dompet dan PIN', 'Transaksi', 'Pencairan dan rekonsiliasi']);
    assert.deepEqual(anak('Penerimaan murid baru'), ['Ringkasan', 'Gelombang dan jalur', 'Tahapan dan petugas', 'Pendaftar', 'Pelaksanaan tes', 'Penilaian']);
    assert.deepEqual(anak('Laporan'), ['Rekap absensi harian', 'Unduh data murid', 'Unduh data wali']);
    assert.deepEqual(anak('Pengaturan'), ['Identitas sekolah', 'Jam dan kehadiran', 'Akun dan akses', 'Notifikasi']);
    assert.deepEqual(anak('Notifikasi'), ['Template aplikasi']);
  });

  it('menu tanpa halaman tersembunyi, induk kosong ikut hilang, dan muncul lagi begitu punya rute', () => {
    const menu = tampil();
    for (const nama of ['Pesan', 'Jadwal ujian', 'Tagihan SPP', 'Seleksi', 'Publikasi', 'Laporan dan audit', 'Audit log']) {
      assert.ok(!judul(menu).includes(nama), nama);
    }
    assert.ok(judul(asli).includes('Audit log'), 'tetap ada di data');
    const berute = (daftar) => daftar.map((i) => {
      if (i.children) return { ...i, children: berute(i.children) };
      return i.title === 'Audit log' ? { ...i, href: `${AKAR}/audit-log` } : i;
    });
    const sesudah = susunMenuPortal('admin-sekolah', berute(asli), SEMUA_NYALA);
    assert.deepEqual(cari(sesudah, 'Laporan dan audit').children.map((i) => i.title), ['Audit log']);
  });

  it('enam menu yang tergantikan tidak ada lagi di data', () => {
    for (const nama of ['Saldo Murid', 'Top-Up Saldo', 'Limit Harian', 'Transaksi Belanja', 'Broadcast Manual', 'Broadcast Terjadwal']) {
      assert.ok(!judul(asli).some((j) => j.toLowerCase() === nama.toLowerCase()), nama);
    }
    assert.equal(halaman(asli).length, ALAMAT.length + 29, '35 tanpa halaman dikurangi 6');
  });

  it('tanpa fitur jurusan induk bernama "Kelas"; WhatsApp mengikuti sakelarnya, pengaturan presensi tetap ada', () => {
    // Kantin tetap menyala: gerbangnya diuji di apps/kantin-gerbang.
    const tanpa = tampil({ fiturEnabledMap: {}, whatsappNonaktif: true, fiturAktif: ['kantin'] });
    assert.ok(judul(tanpa).includes('Kelas'));
    assert.ok(!judul(tanpa).includes('Kelas dan jurusan'));
    assert.ok(!judul(tanpa).includes('Jurusan'));
    assert.ok(judul(tanpa).includes('Presensi pegawai'));
    assert.deepEqual(cari(tanpa, 'Notifikasi').children.map((i) => i.title), ['Template aplikasi']);
    // Tiga karena WhatsApp, satu karena jurusan, satu karena fitur LAD (Salin nilai SAS).
    assert.ok(!judul(tanpa).includes('Salin nilai SAS'));
    assert.equal(alamat(tanpa).length, ALAMAT.length - 5);
    assert.ok(judul(tampil()).includes('Kelas dan jurusan'));
  });

  it('pencarian menu menemukan semua halaman', () => {
    assert.deepEqual(menuDatar(tampil()).map((i) => i.href).toSorted(), ALAMAT.filter((href) => !HREF_MENU_WHATSAPP.has(href)).toSorted());
  });
});

describe('jejak halaman', () => {
  const nama = (jalur) => {
    const { simpul, persis } = jejakMenu(tampil(), jalur);
    return [simpul.map((n) => n.title), persis];
  };

  it('tiga tingkat, alamat terpanjang menang, subhalaman milik menu induknya', () => {
    assert.deepEqual(nama(`${AKAR}/waktu`), [['Pengaturan', 'Jam dan kehadiran', 'Waktu'], true]);
    assert.deepEqual(nama(AKAR), [['Dashboard'], true]);
    assert.deepEqual(nama(`${AKAR}/siswa/nonaktif/`), [['Murid', 'Murid tidak di sekolah'], true]);
    assert.deepEqual(nama(`${AKAR}/siswa/edit/1`), [['Murid', 'Daftar murid'], false]);
    assert.deepEqual(nama(`${AKAR}/absensi-siswa/tambah`), [['Absensi'], false]);
    assert.deepEqual(nama(`${AKAR}/prestasi-Institusi`), [['Prestasi', 'Prestasi sekolah'], true]);
    assert.deepEqual(nama(`${AKAR}/tidak-ada`), [[], false]);
  });

  const gambar = (jalur, onBukaInduk = () => {}) => renderDangkal(mod.jejak.default, { menuItems: tampil(), jalur, onBukaInduk }).render();
  const elemen = (pohon, tag) => cariSemua(pohon, (el) => el.type === tag);

  it('induk menjadi tombol pembuka menu, halaman aktif tebal', () => {
    const dibuka = [];
    const pohon = gambar(`${AKAR}/waktu`, (id) => dibuka.push(id));
    assert.deepEqual(elemen(pohon, 'b').map(teksPohon), ['Waktu']);
    const tombol = elemen(pohon, 'button');
    assert.deepEqual(tombol.map(teksPohon), ['Pengaturan', 'Jam dan kehadiran']);
    tombol[1].props.onClick();
    assert.deepEqual(jejakSimpul(tampil(), dibuka[0]).map((n) => n.title), ['Pengaturan', 'Jam dan kehadiran']);
  });

  it('di subhalaman nama terakhir menautkan daftarnya; alamat di luar menu tanpa jejak', () => {
    const pohon = gambar(`${AKAR}/siswa/tambah`);
    assert.equal(elemen(pohon, 'b').length, 0);
    assert.deepEqual(cariSemua(pohon, (_el, n) => n === 'Link').map((el) => el.props.to), [`${AKAR}/siswa`]);
    assert.equal(gambar(`${AKAR}/tidak-ada`), null);
  });
});

describe('akordeon dan hitungan', () => {
  it('satu induk terbuka di antara saudara; turunannya tidak disentuh', () => {
    const saudara = [{ id: 'a' }, { id: 'b' }];
    assert.deepEqual([...alihBuka(new Set(['a', 'a1']), { id: 'b' }, saudara)].toSorted(), ['a1', 'b']);
    assert.deepEqual([...alihBuka(new Set(['b', 'a1']), { id: 'b' }, saudara)], ['a1']);
  });

  it('hitungan naik melewati dua tingkat', () => {
    const pohon = { children: [{ href: 'x' }, { children: [{ href: 'y' }] }] };
    assert.equal(jumlahSimpul(pohon, { x: 2, y: 3 }), 5);
    assert.equal(jumlahSimpul(pohon, undefined), 0);
  });

  it('grup tanpa label hanya berisi butir sebelum grup pertama', () => {
    assert.deepEqual(kelompokkanMenu([{ id: '1' }, { subheader: 'A' }, { id: '2' }]).map((g) => g.label), [null, 'A']);
    assert.deepEqual(kelompokkanMenu(undefined), []);
  });
});
