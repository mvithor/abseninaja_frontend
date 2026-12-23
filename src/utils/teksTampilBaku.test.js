// FIT-W butir 7 dan 3: teks tampil baku (istilah "murid", tanpa kata ganti "Anda", tanpa em dash) pada layar yang ditinjau,
// dan ikon dekoratif berlabel aria-hidden. Hanya teks tampil: nama variabel, kunci, dan URL tetap memakai `siswa`.
// Berkas dibaca sebagai sumber (komponen layar terlalu besar dirender utuh); komentar dibuang dulu agar yang diperiksa
// hanya kode dan teks yang sampai ke layar.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { KONFIG_DAFTAR_UNGGAH } from '../components/berkas/muatUlangDaftar.js';

const baca = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

/** Membuang komentar baris, blok, dan komentar JSX tanpa menyentuh URL `https://` di dalam teks. */
const tanpaKomentar = (sumber) => sumber
  .replace(/\{\s*\/\*[\s\S]*?\*\/\s*\}/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"`])\/\/.*$/gm, '$1');

const LAYAR = [
  'views/apps/guru-bk/pengaduan/PengaduanList.jsx',
  'views/apps/guru-bk/pengaduan/PengaduanHalaman.jsx',
  'views/apps/guru-bk/pengaduan/PengaduanDetail.jsx',
  'apps/guru-bk/pengaduan/PapanPengaduan.jsx',
  'apps/guru-bk/pengaduan/pengaduanUtil.js',
  'apps/guru-bk/pengaduan/Detail/IsiPengaduan.jsx',
  'apps/guru-bk/pengaduan/Detail/KelolaPengaduanPanel.jsx',
  'apps/guru-bk/pengaduan/Detail/PercakapanPelapor.jsx',
  'apps/guru-bk/pengaduan/Detail/CatatanInternal.jsx',
  'views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx',
  'views/apps/admin-kantin/DompetSiswaPage.jsx',
  'views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx',
  'apps/admin-sekolah/absensi/List/AbsenstiTable.jsx',
  'views/apps/admin-sekolah/guru-mapel/GuruMapelList.jsx',
  'components/berkas/muatUlangDaftar.js',
  'components/dashboard-kepala-jurusan/detail/TindakLanjutGuruCard.jsx',
  'views/apps/kepala-jurusan/profil-siswa/ProfilSiswaDetail.jsx',
  'apps/guru-bk/jurnal/JurnalForm.jsx',
  'apps/guru-bk/jurnal/bagianFormulirLaci.jsx',
  'apps/guru-bk/pengaduan/Detail/CatatPenanganan.jsx',
  'layouts/full/vertical/sidebar/MenuItemsKepalaJurusan.jsx',
  'views/authentication/authForms/FormAktivasi.jsx',
];

describe('teks tampil baku', () => {
  it('tanpa "Anda" dan tanpa em dash pada kode dan teks layar yang ditinjau', () => {
    for (const rel of LAYAR) {
      const kode = tanpaKomentar(baca(rel));
      assert.doesNotMatch(kode, /\bAnda\b|\banda\b/, `${rel}: kata ganti`);
      assert.doesNotMatch(kode, /—/, `${rel}: em dash`);
    }
  });

  it('istilah "siswa" pada teks tampil diganti "murid" (kalimat dan judul, bukan nama variabel)', () => {
    const ADA = [
      ['views/apps/guru-bk/pengaduan/PengaduanList.jsx', ['Pengaduan Anonim Murid', 'Murid mengirim pengaduan tanpa nama']],
      ['views/apps/guru-bk/pengaduan/PengaduanHalaman.jsx', ['Pengaduan anonim murid']],
      ['views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx', ['judulPeramban="Pemetaan Murid"', 'Akun ini belum memiliki kelas tanggung jawab', 'Tidak ada murid yang cocok']],
      ['views/apps/admin-kantin/DompetSiswaPage.jsx', ['Dompet Murid & Top-Up', 'Murid Aktif', 'Murid tidak ditemukan.', 'Gagal memuat daftar murid.', '                      Murid\n']],
      ['views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx', ['>Nama Murid</Typography>', "headerName: 'Nama Murid'", 'absensi murid berdasarkan kelas']],
      ['views/apps/admin-sekolah/guru-mapel/GuruMapelList.jsx', ['Offering (Mapel dan Kelas)']],
      ['components/dashboard-kepala-jurusan/detail/TindakLanjutGuruCard.jsx', ['Kekuatan Murid', 'kekurangan murid', 'bekal utama murid', 'komponen murid ini']],
      ['views/apps/kepala-jurusan/profil-siswa/ProfilSiswaDetail.jsx', ['profil murid, atau murid tidak ditemukan']],
      ['apps/guru-bk/jurnal/JurnalForm.jsx', ['>Murid</CustomFormLabel>', 'Lebih dari satu murid:']],
      ['layouts/full/vertical/sidebar/MenuItemsKepalaJurusan.jsx', ["title: 'Profil Murid'", "title: 'Murid PKL'"]],
    ];
    for (const [rel, daftar] of ADA) {
      const kode = tanpaKomentar(baca(rel));
      for (const teks of daftar) assert.ok(kode.includes(teks), `${rel} harus memuat: ${teks}`);
    }
    const TIDAK_ADA = [
      ['views/apps/guru-bk/pengaduan/PengaduanList.jsx', ['Anonim Siswa', 'anonim siswa', 'dikirim siswa']],
      ['views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx', ['Pemetaan Siswa', 'ada siswa yang']],
      ['views/apps/admin-kantin/DompetSiswaPage.jsx', ['                      Siswa\n', 'Dompet Siswa &', 'Siswa Aktif', 'Siswa tidak ditemukan', 'saldo siswa', 'dompet siswa', 'daftar siswa']],
      ['views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx', ['Nama Siswa']],
      ['apps/guru-bk/jurnal/JurnalForm.jsx', ['>Siswa</CustomFormLabel>', 'satu siswa:']],
      ['layouts/full/vertical/sidebar/MenuItemsKepalaJurusan.jsx', ["title: 'Profil Siswa'", "title: 'Siswa PKL'"]],
      ['components/dashboard-kepala-jurusan/detail/TindakLanjutGuruCard.jsx', ['Kekuatan Siswa', 'kekurangan siswa', 'utama siswa', 'komponen siswa']],
    ];
    for (const [rel, daftar] of TIDAK_ADA) {
      const kode = tanpaKomentar(baca(rel));
      for (const teks of daftar) assert.ok(!kode.includes(teks), `${rel} tidak boleh memuat: ${teks}`);
    }
  });

  it('pengisi jam kosong pada tabel absensi memakai tanda hubung biasa', () => {
    const kode = tanpaKomentar(baca('apps/admin-sekolah/absensi/List/AbsenstiTable.jsx'));
    assert.ok(kode.includes("{showDash ? '-' : (item.jam_masuk || '-')}"));
    assert.ok(kode.includes("{showDash ? '-' : (item.jam_pulang || '-')}"));
  });

  it('pesan pemulihan unggahan memakai "murid"; kunci dan rute tetap memakai siswa', () => {
    assert.equal(KONFIG_DAFTAR_UNGGAH.imporSiswa.labelDaftar, 'daftar murid');
    assert.equal(KONFIG_DAFTAR_UNGGAH.imporWaliSiswa.labelDaftar, 'daftar wali murid');
    assert.equal(KONFIG_DAFTAR_UNGGAH.prestasiSiswa.labelDaftar, 'daftar prestasi murid');
    assert.equal(KONFIG_DAFTAR_UNGGAH.imporSiswa.ruteDaftar, '/dashboard/admin-sekolah/siswa');
    assert.deepEqual(KONFIG_DAFTAR_UNGGAH.imporSiswa.kunciDaftar, [['siswa-paged']]);
  });
});

describe('ikon dekoratif dan tombol ikon', () => {
  it('ikon cetak dan spinner pada kartu rencana PKL dekoratif (tombol sudah bernama dari teksnya)', () => {
    const kode = tanpaKomentar(baca('components/dashboard-kepala-jurusan/detail/CatatanRencanaPklCard.jsx'));
    assert.match(kode, /<IconPrinter[^>]*aria-hidden="true"/);
    assert.match(kode, /<CircularProgress[^>]*aria-hidden="true"/);
  });

  it('tombol mata formulir aktivasi punya nama aksesibel yang berganti, ikonnya aria-hidden', () => {
    const kode = tanpaKomentar(baca('views/authentication/authForms/FormAktivasi.jsx'));
    assert.match(kode, /aria-label=\{showPassword \? 'Sembunyikan sandi' : 'Tampilkan sandi'\}/);
    assert.match(kode, /<Visibility aria-hidden="true" \/>/);
    assert.match(kode, /<VisibilityOff aria-hidden="true" \/>/);
  });

  it('setiap ikon pada DialogPratinjauBerkas memakai aria-hidden (nama dari label teks atau aria-label tombol)', () => {
    const kode = tanpaKomentar(baca('components/berkas/DialogPratinjauBerkas.jsx'));
    const ikon = kode.match(/<Icon[A-Za-z0-9]+[^>]*\/>/g) ?? [];
    assert.ok(ikon.length >= 4, `harus menemukan ikon: ${ikon.length}`);
    for (const tag of ikon) assert.match(tag, /aria-hidden="true"/, tag);
  });
});

describe('teks tampil portal wali', () => {
  const FOLDER = ['views/apps/wali', 'apps/wali', 'components/wali-data', 'components/wali-mobile', 'layouts/wali'];
  const berkas = FOLDER.flatMap((folder) => readdirSync(new URL(`../${folder}`, import.meta.url), { recursive: true })
    .filter((nama) => /\.jsx?$/.test(nama) && !nama.endsWith('.test.js'))
    .map((nama) => `${folder}/${nama}`));

  it('tanpa kata ganti "Anda" di seluruh berkas portal wali', () => {
    assert.ok(berkas.length > 40, `berkas terbaca (${berkas.length})`);
    for (const rel of berkas) assert.doesNotMatch(tanpaKomentar(baca(rel)), /\b[Aa]nda\b/, rel);
  });

  it('kalimat tampil memakai "murid"', () => {
    const ADA = [
      ['views/apps/wali/TugasWali.jsx', 'lewat akun murid.'],
      ['apps/wali/prestasi/RincianPrestasi.jsx', '`Kelompok, ${total} murid`'],
      ['views/apps/wali/DataAnakWali.jsx', 'description="Isi data anak"'],
      ['views/apps/wali/IsiDataWali.jsx', 'description="Isi data anak"'],
    ];
    for (const [rel, teks] of ADA) assert.ok(tanpaKomentar(baca(rel)).includes(teks), `${rel} harus memuat: ${teks}`);
    // "siswa" hanya boleh sebagai nama teknis (variabel, kunci API, URL, kode peran), bukan kata dalam kalimat.
    for (const rel of berkas) {
      assert.doesNotMatch(tanpaKomentar(baca(rel)), /(akun|data|para|setiap) siswa\b|\} siswa\b|>\s*Siswa\b/, rel);
    }
  });
});
