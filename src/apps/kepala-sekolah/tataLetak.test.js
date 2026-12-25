// Pagar statis dashboard kepala sekolah: privasi (tanpa penyimpanan peramban atau konsol), gaya, istilah, menu, dan rute.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('..', import.meta.url).href.replace(/apps\/$/, ''));
const baca = (jalur) => readFileSync(join(SRC, jalur), 'utf8');

function daftarBerkas(jalur) {
  const akar = join(SRC, jalur);
  const hasil = [];
  const telusuri = (dir) => {
    readdirSync(dir).forEach((nama) => {
      const penuh = join(dir, nama);
      if (statSync(penuh).isDirectory()) telusuri(penuh);
      else if (/\.(js|jsx)$/.test(nama) && !/\.test\.js$/.test(nama)) hasil.push(penuh);
    });
  };
  telusuri(akar);
  return hasil;
}

const BERKAS = [
  ...daftarBerkas('apps/kepala-sekolah'),
  ...daftarBerkas('views/apps/kepala-sekolah'),
  join(SRC, 'views/dashboard/KepalaSekolah.jsx'),
  join(SRC, 'layouts/full/vertical/sidebar/MenuItemsKepalaSekolah.jsx'),
];
// Layar Laporan Kalender dipakai portal kepala sekolah tetapi tinggal bersama di agenda-akademik (dipakai empat portal):
// ikut pagar privasi, gaya, dan istilah. Pagar "hanya rute kepala" di bawah tidak berlaku untuknya.
const BERKAS_BERSAMA = daftarBerkas('apps/agenda-akademik').filter((b) => /Laporan/.test(b.split('/').at(-1)));
const BERKAS_GAYA = [...BERKAS, ...BERKAS_BERSAMA];
const JSX_BERKAS = BERKAS_GAYA.filter((b) => b.endsWith('.jsx'));
const nama = (b) => relative(SRC, b);

describe('berkas dashboard kepala sekolah', () => {
  it('ada berkas yang diperiksa', () => {
    assert.ok(BERKAS.length >= 15, `hanya ${BERKAS.length} berkas`);
    assert.ok(BERKAS_BERSAMA.length >= 8, `hanya ${BERKAS_BERSAMA.length} berkas bersama`);
  });

  it('tidak menulis data ke penyimpanan peramban atau konsol, dan tidak memakai HTML mentah', () => {
    BERKAS_GAYA.forEach((b) => {
      const isi = readFileSync(b, 'utf8');
      assert.doesNotMatch(isi, /localStorage|sessionStorage|indexedDB|IndexedDB|document\.cookie/, nama(b));
      assert.doesNotMatch(isi, /console\./, nama(b));
      assert.doesNotMatch(isi, /dangerouslySetInnerHTML|innerHTML/, nama(b));
      assert.doesNotMatch(isi, /persistQueryClient|createSyncStoragePersister|redux-persist/, nama(b));
    });
  });

  it('tanpa em dash dan tanpa kata "Anda" pada teks', () => {
    BERKAS_GAYA.forEach((b) => {
      const isi = readFileSync(b, 'utf8');
      assert.doesNotMatch(isi, /—/, `${nama(b)} memuat em dash`);
      assert.doesNotMatch(isi, /\bAnda\b|\banda\b/, `${nama(b)} memuat kata Anda`);
    });
  });

  it('istilah "murid": kata siswa hanya pada nama variabel dan kunci API', () => {
    BERKAS_GAYA.forEach((b) => {
      const sisa = readFileSync(b, 'utf8').replace(/\b(siswaId|siswa_id|siswaUuid|SISWA_TANPA_HARI_WAJIB|SISWA_HARI_WAJIB_SEDIKIT|jumlah_siswa)\b/g, '');
      assert.doesNotMatch(sisa, /siswa/i, nama(b));
    });
  });

  it('tanpa bayangan, tanpa bobot huruf di luar 400 sampai 700, tanpa warna baru', () => {
    BERKAS_GAYA.forEach((b) => {
      const isi = readFileSync(b, 'utf8');
      assert.doesNotMatch(isi, /boxShadow:\s*(?!'none')\S/, `${nama(b)}: bayangan`);
      assert.doesNotMatch(isi, /elevation=/, `${nama(b)}: elevation`);
      assert.doesNotMatch(isi, /fontWeight[=:]\s*\{?\s*['"]?(?:[89]\d\d|bold|bolder|lighter|[123]\d\d)\b/, `${nama(b)}: bobot huruf`);
      const heks = (isi.match(/#[0-9A-Fa-f]{3,8}\b/g) ?? []).filter((h) => !['#5A6A85', '#F2F6FA'].includes(h));
      assert.deepEqual(heks, [], `${nama(b)}: warna di luar tema`);
    });
  });

  it('radius kartu 8 px dan garis 1 px', () => {
    const gaya = baca('apps/kepala-sekolah/komponen/gaya.js');
    assert.match(gaya, /borderRadius: '8px'/);
    assert.match(gaya, /border: '1px solid'/);
    assert.match(gaya, /boxShadow: 'none'/);
  });

  it('ikon Tabler dekoratif memakai aria-hidden', () => {
    JSX_BERKAS.forEach((b) => {
      const isi = readFileSync(b, 'utf8');
      (isi.match(/<Icon(?!Button\b)[A-Za-z]+\b[^>]*>/g) ?? []).forEach((tag) => {
        assert.match(tag, /aria-hidden="true"/, `${nama(b)}: ${tag}`);
      });
    });
  });

  it('tanpa tautan, tombol, atau teks yang mengajak ke peringkat guru, ekspor, atau setuju dan tolak izin', () => {
    JSX_BERKAS.forEach((b) => {
      const isi = readFileSync(b, 'utf8');
      assert.doesNotMatch(isi, /(?:to|href)=\{?['"`][^'"`]*peringkat/i, `${nama(b)}: tautan peringkat`);
      // Laporan Bulanan memang halaman unduhan PDF, dan Ringkasan punya "Unduh ringkasan" (angka tampil, tanpa nama);
      // larangan lain tetap berlaku pada keduanya.
      const berunduhan = ['views/apps/kepala-sekolah/LaporanBulananPage.jsx', 'views/dashboard/KepalaSekolah.jsx', 'views/apps/kepala-sekolah/PmbPage.jsx', 'views/apps/kepala-sekolah/KehadiranMuridPage.jsx', 'views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx', 'views/apps/kepala-sekolah/kinerja-guru/KepalaKinerja.jsx'].includes(nama(b));
      const terlarang = berunduhan ? />\s*(Setujui|Tolak|Ekspor)/i : />\s*(Setujui|Tolak|Ekspor|Unduh)/i;
      assert.doesNotMatch(isi, terlarang, `${nama(b)}: tombol terlarang`);
    });
  });
});

describe('renderer menu bersama', () => {
  it('ikon SVG Tabler pada item menu dekoratif (aria-hidden) di kedua ukuran', () => {
    const isi = baca('layouts/full/vertical/sidebar/NavItem/index.jsx');
    const ikon = isi.match(/<Icon\b[^>]*\/>/g) ?? [];
    assert.equal(ikon.length, 2);
    ikon.forEach((tag) => assert.match(tag, /aria-hidden="true"/));
  });
});

describe('menu dan rute kepala sekolah', () => {
  it('menu: Ringkasan, Kehadiran Murid, Sesi Mengajar, Murid Perlu Perhatian, Kinerja Guru, Kehadiran Pegawai, Laporan Bulanan, Laporan Kalender, PMB, Bantuan dan Sumber Data, berurutan', () => {
    const isi = baca('layouts/full/vertical/sidebar/MenuItemsKepalaSekolah.jsx');
    const judul = [...isi.matchAll(/title: '([^']+)'/g)].map((x) => x[1]);
    assert.deepEqual(judul, ['Ringkasan', 'Kehadiran Murid', 'Sesi Mengajar', 'Murid Perlu Perhatian', 'Kinerja Guru', 'Kehadiran Pegawai', 'Laporan Bulanan', 'Laporan Kalender', 'PMB', 'Bantuan dan Sumber Data']);
    const href = [...isi.matchAll(/href: '([^']+)'/g)].map((x) => x[1]);
    assert.deepEqual(href, [
      '/dashboard/kepala-sekolah',
      '/dashboard/kepala-sekolah/kehadiran-murid',
      '/dashboard/kepala-sekolah/sesi',
      '/dashboard/kepala-sekolah/murid-perlu-perhatian',
      '/dashboard/kepala-sekolah/kinerja-guru',
      '/dashboard/kepala-sekolah/kehadiran-pegawai',
      '/dashboard/kepala-sekolah/laporan-bulanan',
      '/dashboard/kepala-sekolah/laporan-kalender',
      '/dashboard/kepala-sekolah/pmb',
      '/dashboard/kepala-sekolah/bantuan',
    ]);
  });

  it('semua tujuan menu terdaftar sebagai rute di bawah ProtectedRoute pegawai dan portal kepala-sekolah', () => {
    const router = baca('routes/Router.jsx');
    const mulai = router.indexOf("path: 'dashboard/kepala-sekolah'");
    assert.ok(mulai > 0);
    const blokRute = router.slice(mulai, router.indexOf("path: 'dashboard/waka-kurikulum'"));
    assert.match(blokRute, /ProtectedRoute allowedRoles=\{\['pegawai'\]\} requirePortal="kepala-sekolah"/);
    ['kehadiran-murid', 'sesi', 'murid-perlu-perhatian', 'kinerja-guru', 'laporan-bulanan', 'laporan-kalender', 'pmb', 'bantuan'].forEach((sub) => {
      assert.match(blokRute, new RegExp(`path: '${sub}'`), sub);
    });
    assert.match(blokRute, /path: '', element: <DashboardKepalaSekolah \/>/);
  });

  it('kontrak mengurus jalur kepala sekolah saja: tidak ada panggilan ke rute admin atau waka dari berkas baru', () => {
    BERKAS.forEach((b) => {
      const isi = readFileSync(b, 'utf8');
      assert.doesNotMatch(isi, /\/api\/v1\/(admin-sekolah|waka|guru|super-admin)/, nama(b));
    });
  });

  it('tidak menyentuh berkas terlarang: telemetri dan konfigurasi tidak diimpor', () => {
    BERKAS_GAYA.forEach((b) => {
      const isi = readFileSync(b, 'utf8');
      assert.doesNotMatch(isi, /telemetri|ErrorBoundary|views\/landing/, nama(b));
    });
  });
});

// Kepatuhan harian (Kinerja Guru): pada tablet tegak kolom Status dulu terpotong karena jumlah lebar minimum kolom melebihi
// kotak tabel yang `overflow:hidden`. Di atas 720 px tabelnya masih berbentuk kolom.
describe('tabel kepatuhan guru muat tanpa terpotong', () => {
  const css = `${baca('apps/kepala-sekolah/desain/kg.css')}\n${baca('apps/kepala-sekolah/desain/kg-tabel.css')}`;
  // Aturan `--c` yang berlaku pada lebar layar itu: yang terakhir di berkas di antara yang media-nya cocok.
  const kolomPada = (lebar) => {
    let batas = Infinity;
    let hasil = null;
    css.split('\n').forEach((baris) => {
      const media = baris.match(/^@media \(max-width:(\d+)px\)/);
      if (media) batas = Number(media[1]);
      else if (baris.startsWith('}')) batas = Infinity;
      const aturan = baris.match(/\.kp \.kg-t-day\{--c:([^}]+)\}/);
      if (aturan && lebar <= batas) hasil = aturan[1];
    });
    return hasil.match(/minmax\([^)]*\)|\S+/g);
  };
  const minimum = (jalur) => Number.parseFloat(jalur.startsWith('minmax(') ? jalur.slice(7) : jalur);
  // Celah antarkolom 16 px dan bantalan baris 20 px kiri kanan. Kotak tabel terukur = lebar layar dikurangi 116 px.
  const lebarPalingSempit = (lebar) => {
    const kolom = kolomPada(lebar);
    return kolom.reduce((n, j) => n + minimum(j), 0) + 16 * (kolom.length - 1) + 40;
  };

  it('pada 721, 768, 800, dan 834 px jumlah lebar minimum tidak melebihi kotak tabel', () => {
    for (const lebar of [721, 768, 800, 834]) {
      assert.ok(lebarPalingSempit(lebar) <= lebar - 116, `${lebar} px: butuh ${lebarPalingSempit(lebar)}, ada ${lebar - 116}`);
    }
  });

  it('nama guru yang boleh turun baris juga memecah kata panjang tanpa spasi', () => {
    const aturan = css.match(/^@media \(max-width:900px\)\{[\s\S]*?^\}/m)[0].match(/\.kp \.kg-t-day \.who b\{([^}]+)\}/)[1];
    assert.match(aturan, /white-space:normal/);
    assert.match(aturan, /overflow-wrap:(anywhere|break-word)/);
  });

  it('lima kolom tetap ada dan kolom rancangan di layar lebar tidak berubah', () => {
    assert.equal(kolomPada(768).length, 5);
    assert.deepEqual(kolomPada(1440), ['minmax(200px,2fr)', '64px', 'minmax(110px,1fr)', 'minmax(110px,1fr)', '170px']);
  });
});
