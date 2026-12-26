// `siswa.nis` berisi NISN (backend operasional.MD bagian 95), jadi layar yang menampilkannya menulis "NISN".
// Pemilik memutuskan semua layar menulis NISN, termasuk alumni dan LAD. Kunci API dan nama variabel tetap `nis`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('..', import.meta.url));

// Halaman publik bukan bagian aplikasi; di sana "NIS/NISN" disebut sebagai dua jenis data.
const DIKECUALIKAN = ['views/landing/', 'views/privacy-policy/'];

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
