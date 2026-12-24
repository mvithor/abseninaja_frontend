// `siswa.nis` berisi NISN (backend operasional.MD bagian 95), jadi layar yang menampilkannya menulis "NISN".
// Kunci API dan nama variabel tetap `nis`. Yang dikecualikan di bawah belum tentu NISN atau digarap penulis lain.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('..', import.meta.url));

const DIKECUALIKAN = [
  // Di luar wilayah tugas ini.
  'apps/guru-sekolah/', 'views/apps/guru-sekolah/', 'views/landing/', 'views/privacy-policy/',
  // Data contoh dan kamus, bukan teks layar.
  'demo/', 'mocks/', 'utils/telemetri/', 'apps/guru-lad/sambungan/contohKontrak.js',
  // LAD: nomor diketik guru bebas (tanpa aturan NISN), bercampur dengan NISN pada kelas tersambung.
  'apps/guru-lad/',
  // Alumni impor lama menyimpan NIS lokal di kolom yang sama; templat impor punya kolom nis dan nisn.
  'apps/admin-sekolah/alumni/List/AlumniDetailContent.jsx', 'apps/admin-sekolah/alumni/Import/AlumniImportForm.jsx',
];

const berkas = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((e) => {
  const jalur = join(folder, e.name);
  if (e.isDirectory()) return berkas(jalur);
  return /\.(js|jsx|ts|tsx)$/.test(e.name) && !/\.test\./.test(e.name) ? [jalur] : [];
});

const tanpaKomentar = (isi) => isi.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

test('teks layar di luar pengecualian menulis NISN, bukan NIS', () => {
  const sisa = berkas(SRC).flatMap((jalur) => {
    const nama = relative(SRC, jalur);
    if (DIKECUALIKAN.some((d) => nama.startsWith(d))) return [];
    return tanpaKomentar(readFileSync(jalur, 'utf8')).split('\n')
      .filter((baris) => /\bNIS\b/.test(baris))
      .map((baris) => `${nama}: ${baris.trim()}`);
  });
  assert.deepEqual(sisa, []);
});
