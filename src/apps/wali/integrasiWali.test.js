// Sambungan antarhalaman portal orang tua: tema kerangka, status kehadiran, tautan antarhalaman, dan menu samping.
import { before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { muatModulUji, renderDangkal } from '../../utils/ujiKomponen.js';

let m;

before(async () => {
  m = await muatModulUji({
    tata: 'src/layouts/wali/LayoutWali.jsx',
    status: 'src/components/wali-mobile/mobileConfig.js',
    warna: 'src/apps/wali/pantau/warna.js',
  }, {
    tiruan: { 'useLogout$': 'export default () => () => {};' },
  });
});

const siapkan = () => {
  globalThis.__uji = {
    state: { user: { role: 'wali siswa', name: 'Wali' }, customizer: {} },
    location: { pathname: '/dashboard/wali', search: '' },
    useQuery: () => ({ data: undefined }),
  };
};

describe('kerangka portal orang tua', () => {
  it('semua halaman wali memakai tema desain dan jarak rancangan, tanpa pembungkus lebar tersendiri', () => {
    siapkan();
    const { portal, halaman } = renderDangkal(m.tata.default).render().props;
    const jalur = [
      '', '/kehadiran', '/jadwal', '/tugas', '/tugas/1', '/nilai', '/izin', '/izin/ajukan', '/izin/1', '/prestasi', '/ekskul', '/guru',
      '/data-anak', '/isi/1/ekonomi', '/profil', '/notifikasi', '/pengumuman', '/lainnya',
    ];
    assert.deepEqual(jalur.filter((j) => !portal.isiDesain(`/dashboard/wali${j}`)), []);
    assert.equal(portal.jarakDesain.padding, '32px 32px 64px !important');
    assert.equal(halaman.type.name, 'Outlet');
  });
});

describe('status Hadir', () => {
  it('memakai warna Hadir rancangan (ungu merek), bukan hijau milik Sakit', () => {
    const { nadaKehadiran, nadaBadge } = m.status;
    const { warnaNada } = m.warna;
    ['Hadir', 'Masuk'].forEach((s) => assert.deepEqual(warnaNada(nadaKehadiran(s)), warnaNada('hadir'), s));
    assert.deepEqual(warnaNada(nadaBadge('HADIR')), warnaNada('hadir'));
    assert.notDeepEqual(warnaNada(nadaKehadiran('Hadir')), warnaNada(nadaKehadiran('Sakit')));
  });
});

describe('keseragaman antar halaman', () => {
  const baca = (berkas) => readFileSync(new URL(berkas, import.meta.url), 'utf8');

  it('jarak antar blok Izin dan Isi Data sama dengan rancangan', () => {
    for (const [berkas, pilih] of [['./izin/izin.css', '.iz.hal'], ['./data-anak/da.css', '.da']]) {
      const css = baca(berkas);
      const aturan = css.split('\n').filter((b) => b.startsWith(`${pilih}{`));
      assert.match(aturan[0], /gap:32px/, berkas);
      assert.match(aturan[1] || '', /gap:24px/, berkas);
    }
  });

  it('nama kelas di catatan Tugas tidak dipaksa satu baris sendiri', () => {
    const css = baca('./tugas/tugas.css');
    assert.doesNotMatch(css, /\.note b\{display:block/);
    assert.match(css, /\.note \.tx>b\{display:block\}/);
  });

  it('semester berangka Romawi ditulis seperti halaman lain', async () => {
    const { labelSemester } = await import('../../components/wali-mobile/mobileConfig.js');
    assert.equal(labelSemester({ semester: 'I', tahun_ajaran: '2026/2027' }), 'Semester ganjil 2026/2027');
    assert.equal(labelSemester({ semester: 'II' }), 'Semester genap');
    assert.equal(labelSemester({ semester: 'ganjil' }), 'Semester ganjil');
  });

  it('gaya dialog dan panah Kehadiran tidak bocor ke halaman lain yang juga memakai .bw', () => {
    const dialog = baca('./prestasi/dialog.css');
    assert.doesNotMatch(dialog, /^\.bw /m);
    assert.doesNotMatch(baca('./kehadiran/kehadiran.css'), /^\.bw \.ib[{:]/m);
    assert.match(baca('./tugas/tugas.css'), /\.bw\.tgs-w \.note b\{display:inline;/);
  });

  it('pemilih anak Kehadiran dan Jadwal memberi nama lengkap untuk inisial', () => {
    assert.match(baca('./kehadiran/BilahAnak.jsx'), /nama: a\.nama, label: a\.panggil/);
  });

  it('tanggal notifikasi tidak diawali titik pemisah saat turun baris di ponsel', () => {
    const sumber = baca('../../views/apps/wali/NotifikasiWali.jsx');
    assert.doesNotMatch(sumber, />· \{formatWaktu/);
    assert.match(sumber, /'&::before': \{ content: \{ xs: 'none', sm: '"· "' \} \}/);
  });

  it('identitas anak tunggal memakai satu komponen di semua halaman, dengan gayanya sendiri', () => {
    assert.match(baca('./pantau/AnakTunggal.jsx'), /<span className="avt" aria-hidden="true">\{inisial\(/);
    assert.match(baca('./pantau/AnakTunggal.jsx'), /import '\.\/bilahPilihAnak\.css';/);
    for (const berkas of ['./pantau/BilahPilihAnak.jsx', './kehadiran/BilahAnak.jsx', './izin/HalamanIzin.jsx', '../../views/apps/wali/TugasWali.jsx']) {
      assert.match(baca(berkas), /<AnakTunggal /, berkas);
      assert.doesNotMatch(baca(berkas), /className="kidone"/, berkas);
    }
  });
});
