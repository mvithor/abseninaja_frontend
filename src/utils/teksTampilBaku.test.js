// FIT-W butir 7 dan 3: teks tampil baku (istilah "murid", tanpa kata ganti "Anda", tanpa em dash) pada layar yang ditinjau,
// dan ikon dekoratif berlabel aria-hidden. Hanya teks tampil: nama variabel, kunci, dan URL tetap memakai `siswa`.
// Berkas dibaca sebagai sumber (komponen layar terlalu besar dirender utuh); komentar dibuang dulu agar yang diperiksa
// hanya kode dan teks yang sampai ke layar.
import { readFileSync } from 'node:fs';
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
  'views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx',
  'views/apps/admin-kantin/DompetSiswaPage.jsx',
  'views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx',
  'apps/admin-sekolah/absensi/List/AbsenstiTable.jsx',
  'views/apps/admin-sekolah/guru-mapel/GuruMapelList.jsx',
  'components/berkas/muatUlangDaftar.js',
  'components/dashboard-kepala-jurusan/detail/TindakLanjutGuruCard.jsx',
  'views/apps/kepala-jurusan/profil-siswa/ProfilSiswaDetail.jsx',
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
      ['views/apps/guru-bk/pengaduan/PengaduanList.jsx', ['Pengaduan Anonim Murid', 'Pengaduan anonim murid', 'dikirim murid secara anonim']],
      ['views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx', ['title="Pemetaan Murid"', 'Akun ini belum memiliki kelas tanggung jawab', 'Tidak ada murid yang cocok']],
      ['views/apps/admin-kantin/DompetSiswaPage.jsx', ['Dompet Murid & Top-Up', 'Murid Aktif', 'Murid tidak ditemukan.', 'Gagal memuat daftar murid.']],
      ['views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx', ['>Nama Murid</Typography>', "headerName: 'Nama Murid'", 'absensi murid berdasarkan kelas']],
      ['views/apps/admin-sekolah/guru-mapel/GuruMapelList.jsx', ['Offering (Mapel dan Kelas)']],
      ['components/dashboard-kepala-jurusan/detail/TindakLanjutGuruCard.jsx', ['Kekuatan Murid', 'kekurangan murid', 'bekal utama murid', 'komponen murid ini']],
      ['views/apps/kepala-jurusan/profil-siswa/ProfilSiswaDetail.jsx', ['profil murid, atau murid tidak ditemukan']],
    ];
    for (const [rel, daftar] of ADA) {
      const kode = tanpaKomentar(baca(rel));
      for (const teks of daftar) assert.ok(kode.includes(teks), `${rel} harus memuat: ${teks}`);
    }
    const TIDAK_ADA = [
      ['views/apps/guru-bk/pengaduan/PengaduanList.jsx', ['Anonim Siswa', 'anonim siswa', 'dikirim siswa']],
      ['views/apps/guru-bk/pemetaan-siswa/PemetaanSiswaList.jsx', ['Pemetaan Siswa', 'ada siswa yang']],
      ['views/apps/admin-kantin/DompetSiswaPage.jsx', ['Dompet Siswa &', 'Siswa Aktif', 'Siswa tidak ditemukan', 'saldo siswa', 'dompet siswa', 'daftar siswa']],
      ['views/apps/admin-sekolah/rekap-absensi-global/RekapAbsensiGlobalList.jsx', ['Nama Siswa']],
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

describe('ikon dekoratif', () => {
  it('setiap ikon pada DialogPratinjauBerkas memakai aria-hidden (nama dari label teks atau aria-label tombol)', () => {
    const kode = tanpaKomentar(baca('components/berkas/DialogPratinjauBerkas.jsx'));
    const ikon = kode.match(/<Icon[A-Za-z0-9]+[^>]*\/>/g) ?? [];
    assert.ok(ikon.length >= 4, `harus menemukan ikon: ${ikon.length}`);
    for (const tag of ikon) assert.match(tag, /aria-hidden="true"/, tag);
  });
});
