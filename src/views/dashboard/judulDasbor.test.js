import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const baca = (nama) => readFileSync(new URL(`./${nama}`, import.meta.url), 'utf8');
const daftarDasbor = readdirSync(new URL('./', import.meta.url)).filter((n) => /^[A-Z].*\.jsx$/.test(n));

// Judul tab diatur PageContainer (react-helmet). Tanpa itu, judul tab tertinggal
// dari halaman sebelumnya (mis. "Masuk | Absenin Aja") sesudah login.
describe('judul tab dasbor', () => {
  it('Admin Sekolah memakai PageContainer berjudul Dasbor Admin Sekolah', () => {
    const s = baca('AdminSekolah.jsx');
    assert.match(s, /import PageContainer from 'src\/components\/container\/PageContainer'/);
    assert.match(s, /<PageContainer title="Dasbor Admin Sekolah"/);
    assert.match(s, /<\/PageContainer>/);
  });

  it('Super Admin memakai PageContainer berjudul Dasbor Super Admin', () => {
    const s = baca('SuperAdmin.jsx');
    assert.match(s, /import PageContainer from 'src\/components\/container\/PageContainer'/);
    assert.match(s, /<PageContainer title="Dasbor Super Admin"/);
    assert.match(s, /<\/PageContainer>/);
  });

  it('setiap dasbor peran memakai PageContainer dengan judul terisi dan bukan judul halaman masuk', () => {
    assert.ok(daftarDasbor.length >= 9, `dasbor ditemukan: ${daftarDasbor.join(', ')}`);
    for (const nama of daftarDasbor) {
      const s = baca(nama);
      // Hanya dasbor kepala sekolah yang berjudul templat (jabatan mengikuti bentuk pendidikan sekolah); semua dasbor lain
      // wajib berjudul teks tetap supaya judul akhirnya dapat diperiksa di sini.
      // Dasbor guru sekolah berdesain baru juga memakai HalamanKepsek (PageContainer di dalamnya) dengan judul tetap.
      // Dasbor Waka Kurikulum berdesain baru memakai HalamanWaka (PageContainer di dalamnya, diperiksa di bawah).
      const pola = nama === 'KepalaSekolah.jsx'
        ? /<HalamanKepsek\s+judul=\{`Ringkasan \$\{jabatan\}`\}/
        : nama === 'GuruSekolah.jsx'
          ? /<HalamanKepsek\s+judul="([^"]+)"/
          : nama === 'WakaKurikulum.jsx'
            ? /<HalamanWaka\s+judul="([^"]+)"/
          : nama === 'GuruBk.jsx'
            ? /<HalamanBk\s+judulPeramban="([^"]+)"/
            : /<PageContainer\s+title="([^"]+)"/;
      const judul = s.match(pola);
      assert.ok(judul, `${nama} tanpa PageContainer berjudul`);
      if (nama !== 'KepalaSekolah.jsx') assert.doesNotMatch(judul[1], /masuk/i, `${nama} berjudul halaman masuk`);
    }
  });

  it('HalamanWaka meneruskan judulnya ke PageContainer', () => {
    assert.match(baca('../../apps/waka-kurikulum/tampilan/HalamanWaka.jsx'), /<PageContainer title=\{judul\}/);
  });

  it('HalamanBk (dasbor Guru BK) meneruskan judulPeramban ke judul PageContainer', () => {
    assert.match(baca('../../apps/guru-bk/tampilan/HalamanBk.jsx'), /<PageContainer\s+title=\{judulPeramban\}/);
  });
});
