// Sesi terbatas presensi (`aksesPresensiWeb: "SAJA"`): tata letak tidak boleh memanggil rute di luar
// /api/v1/presensi-pegawai/*. Uji ini membaca sumber tata letak (tidak dapat menjalankan peramban) dan menjaga dua hal:
// (1) setiap pemanggil otomatis yang dikenal sudah dialihkan atau dimatikan untuk sesi SAJA, (2) pemanggil otomatis
// BARU di tata letak membuat uji ini gagal sampai ditinjau.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pakaiKerangkaAdmin } from '../../theme/admin/rute.js';

const AKAR = fileURLToPath(new URL('../../../', import.meta.url));
const baca = (rel) => readFileSync(join(AKAR, rel), 'utf8');

const semuaSumber = (dir, hasil = []) => {
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) semuaSumber(p, hasil);
    else if (/\.(jsx?)$/.test(nama) && !/\.test\./.test(nama)) hasil.push(p);
  }
  return hasil;
};

// Pola pemanggil jaringan: axios langsung atau hook data. Komentar tidak dihitung.
const tanpaKomentar = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const POLA_PANGGILAN = /axiosInstance\s*\.\s*(get|post|put|patch|delete)\s*\(|\buseQuery\s*\(|\buseMutation\s*\(|\bfetch\s*\(/;

describe('pemanggil otomatis di tata letak', () => {
  // Berkas di tata letak dan hook bersama yang memanggil jaringan, dengan penjelasan perlakuannya untuk sesi SAJA.
  const DIKENAL = {
    'src/hooks/useKonteks.js': 'jalur dialihkan ke /api/v1/presensi-pegawai/konteks',
    'src/hooks/useLogout.js': 'logout memakai /api/v1/presensi-pegawai/logout',
    // Tiga berkas kerangka admin: FullLayout memuatnya hanya untuk peran admin sekolah, bukan sesi SAJA (pegawai).
    'src/layouts/admin-sekolah/useHitunganIzin.js': 'hanya kerangka admin sekolah',
    'src/layouts/admin-sekolah/useMenuAdmin.js': 'hanya kerangka admin sekolah',
    'src/layouts/admin-sekolah/useSumberPencarian.js': 'hanya kerangka admin sekolah',
    'src/layouts/full/vertical/sidebar/SidebarItems.jsx': 'jurusan dan WhatsApp hanya admin sekolah; probe LAD dimatikan',
    'src/layouts/waka-kurikulum/useHitunganWaka.js': 'lencana Buka Kunci: hanya persona Waka, mati untuk sesi SAJA',
    // Dua berkas kerangka BK: hanya di portal BK, dan mati untuk sesi SAJA lewat useKonteksKerangkaBk (diperiksa di bawah).
    'src/layouts/guru-bk/useHitunganBk.js': 'hanya kerangka BK',
    'src/layouts/guru-bk/useSumberPencarianBk.js': 'hanya kerangka BK',
  };

  it('daftar pemanggil di src/layouts dan src/hooks sama dengan yang sudah ditinjau', () => {
    const ditemukan = [...semuaSumber(join(AKAR, 'src/layouts')), ...semuaSumber(join(AKAR, 'src/hooks'))]
      .filter((p) => POLA_PANGGILAN.test(tanpaKomentar(readFileSync(p, 'utf8'))))
      .map((p) => relative(AKAR, p).split(sep).join('/'))
      .sort();
    assert.deepEqual(ditemukan, Object.keys(DIKENAL).sort());
  });

  it('kontrol positif: pola menandai panggilan jaringan nyata dan mengabaikan komentar', () => {
    assert.match("await axiosInstance.get('/x')", POLA_PANGGILAN);
    assert.match('const { data } = useQuery({', POLA_PANGGILAN);
    assert.doesNotMatch(tanpaKomentar("// axiosInstance.get('/x')\n/* useQuery( */"), POLA_PANGGILAN);
  });

  it('pemanggil kerangka admin hanya diimpor kerangka admin, dan FullLayout menjaganya menurut peran', () => {
    const pengimpor = (nama) => semuaSumber(join(AKAR, 'src'))
      .filter((p) => new RegExp(`(from\\s+|import\\()['"][^'"]*/${nama}(\\.jsx?)?['"]`).test(tanpaKomentar(readFileSync(p, 'utf8'))))
      .map((p) => relative(AKAR, p).split(sep).join('/'));
    for (const nama of ['useHitunganIzin', 'useMenuAdmin', 'useSumberPencarian', 'SidebarAdmin', 'BilahAtasAdmin', 'PencarianAdmin']) {
      const daftar = pengimpor(nama);
      assert.ok(daftar.length > 0, `${nama}: kontrol positif`);
      // Bilah BK memakai kolom cari yang sama dengan sumber data BK (useSumber di portalnya, diperiksa di bawah).
      const luar = daftar.filter((p) => !(nama === 'PencarianAdmin' && p === 'src/layouts/guru-bk/BilahAtasBk.jsx'));
      for (const p of luar) assert.ok(p.startsWith('src/layouts/admin-sekolah/'), `${nama} diimpor ${p}`);
    }
    // Kepala sekolah memakai kerangka yang sama lewat satu pembungkus, dan setiap sumber data adminnya diganti.
    assert.deepEqual(pengimpor('KerangkaAdmin'), [
      'src/layouts/admin-kantin/KerangkaKantin.jsx', 'src/layouts/full/FullLayout.jsx', 'src/layouts/guru-bk/KerangkaBk.jsx',
      'src/layouts/guru-sekolah/KerangkaGuru.jsx', 'src/layouts/guru-sekolah/KerangkaPegawai.jsx', 'src/layouts/guru-sekolah/KerangkaPresensi.jsx',
      'src/layouts/kepala-sekolah/KerangkaKepsek.jsx', 'src/layouts/waka-kurikulum/KerangkaWaka.jsx', 'src/layouts/wali/LayoutWali.jsx',
    ]);
    // Waka: menu dan lencana sendiri, tanpa pencarian, sehingga sumber pencarian admin tidak pernah terpasang.
    const portalWaka = tanpaKomentar(baca('src/layouts/waka-kurikulum/portalKerangkaWaka.js'));
    for (const hook of ['useMenu', 'useHitungan']) assert.match(portalWaka, new RegExp(`\\b${hook}:`), `portalKerangkaWaka ${hook}`);
    assert.match(portalWaka, /tanpaCari: true/);
    assert.match(tanpaKomentar(baca('src/layouts/full/pilihKerangka.js')), /pakaiKerangkaWaka\(jalur, canAccessPortal\(user, 'waka-kurikulum'\)\)/);
    assert.match(tanpaKomentar(baca('src/layouts/waka-kurikulum/useHitunganWaka.js')), /!sesiPresensiSaja\(user\.accessToken\)/);
    const konteksBk = tanpaKomentar(baca('src/layouts/guru-bk/useKonteksKerangkaBk.js'));
    assert.match(konteksBk, /!sesiPresensiSaja\(token\)/);
    assert.match(konteksBk, /useKonteksBk\(\{ aktif: boleh \}\)/);
    // Orang tua: di balik penjaga peran 'wali siswa', dengan menu, lencana, dan bilah atas sendiri (tanpa pencarian admin).
    const tataWali = tanpaKomentar(baca('src/layouts/wali/LayoutWali.jsx'));
    for (const kunci of ['useMenu', 'useHitungan', 'Bilah']) assert.match(tataWali, new RegExp(`\\b${kunci}:`), `LayoutWali ${kunci}`);
    assert.match(tanpaKomentar(baca('src/routes/Router.jsx')), /allowedRoles=\{\['wali siswa'\]\} requirePortal="wali" \/>,\s*children: \[\s*\{\s*element: <LayoutWali \/>/);
    for (const berkas of [
      'src/layouts/kepala-sekolah/portalKepsek.js', 'src/layouts/guru-sekolah/portalGuru.js', 'src/layouts/guru-sekolah/portalPresensi.js',
      'src/layouts/guru-bk/portalKerangkaBk.js',
    ]) {
      const portal = tanpaKomentar(baca(berkas));
      for (const hook of ['useMenu', 'useHitungan', 'useSumber']) assert.match(portal, new RegExp(`\\b${hook}:`), `${berkas} ${hook}`);
    }
    assert.match(tanpaKomentar(baca('src/layouts/guru-sekolah/portalPegawai.js')), /\.\.\.PORTAL_PRESENSI_SAJA, useMenu: useMenuPegawai/);
    assert.match(tanpaKomentar(baca('src/layouts/guru-sekolah/useMenuPegawai.js')), /!sesiPresensiSaja\(user\.accessToken\)/);
    const tata = tanpaKomentar(baca('src/layouts/full/FullLayout.jsx'));
    assert.match(tata, /if \(kerangka === 'admin'\) return <KerangkaAdmin /);
    assert.match(tanpaKomentar(baca('src/layouts/full/pilihKerangka.js')), /if \(pakaiKerangkaAdmin\(jalur, user\?\.role\)\) return 'admin';/);
    assert.equal(tata.match(/<KerangkaAdmin\b/g).length, 1);
    assert.equal(pakaiKerangkaAdmin('/dashboard/admin-sekolah', 'pegawai'), false);
    assert.equal(pakaiKerangkaAdmin('/dashboard/admin-sekolah', 'admin sekolah'), true);
  });

  it('useKonteks dan useLogout memilih jalur menurut klaim sesi', () => {
    const konteks = baca('src/hooks/useKonteks.js');
    assert.match(konteks, /jalurKonteks\(accessToken\)/);
    assert.doesNotMatch(konteks, /get\('\/api\/v1\/konteks'\)/);
    const logout = baca('src/hooks/useLogout.js');
    assert.match(logout, /jalurLogout\(accessToken\)/);
    assert.doesNotMatch(logout, /delete\('\/api\/v1\/logout'/);
  });

  it('probe LAD mati untuk sesi SAJA dan kueri portal lain hanya untuk admin sekolah', () => {
    const sidebar = baca('src/layouts/full/vertical/sidebar/SidebarItems.jsx');
    assert.match(sidebar, /sesiPresensiSaja\(user\?\.accessToken\)/);
    assert.match(sidebar, /useAksesLad\(\{ aktif: !hanyaArsip && !sesiTerbatas \}\)/);
    assert.match(sidebar, /bolehLad = boleh && !hanyaArsip && !sesiTerbatas/);
    const kueriAdmin = sidebar.match(/enabled: role === 'admin sekolah'/g) ?? [];
    assert.equal(kueriAdmin.length, 2, 'jurusan-fitur-status dan status WhatsApp hanya untuk admin sekolah');
  });

  it('tautan Ganti Password disembunyikan pada sesi SAJA', () => {
    const profil = baca('src/layouts/full/vertical/header/ProfileMenu.jsx');
    assert.match(profil, /sesiPresensiSaja\(user\?\.accessToken\) \? \[\] : dropdownData\.profileAdmin/);
    assert.match(profil, /tautanProfil\.map/);
    assert.doesNotMatch(profil, /dropdownData\.profileAdmin\.map/);
  });

  it('lonceng notifikasi tidak ada di header (tidak ada pemanggil kotak masuk)', () => {
    for (const rel of ['src/layouts/full/vertical/header/Header.jsx', 'src/layouts/full/horizontal/header/Header.jsx']) {
      assert.doesNotMatch(baca(rel), /Notifications|notifikasi/i, rel);
    }
  });

  it('rute portal presensi tidak memuat panggilan di luar /presensi-pegawai pada layar pegawai', () => {
    for (const rel of [
      'src/views/apps/presensi-pegawai/PresensiGuru.jsx', 'src/views/apps/presensi-pegawai/UnduhPresensi.jsx',
    ]) {
      const sumber = tanpaKomentar(baca(rel));
      assert.doesNotMatch(sumber, /axiosInstance\s*\.\s*(get|post|put|patch|delete)/, `${rel} tidak memanggil langsung`);
      assert.doesNotMatch(sumber, /\/api\/v1\/(?!presensi-pegawai)/, rel);
    }
    const api = baca('src/apps/presensi-pegawai/apiPresensiPegawai.js');
    assert.match(api, /pegawai: '\/api\/v1\/presensi-pegawai'/);
  });
});
