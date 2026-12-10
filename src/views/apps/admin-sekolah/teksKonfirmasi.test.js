// Teks dialog hapus dan konfirmasi admin sekolah: kalimat baku tanpa "Anda" dan tanpa spasi sebelum "?".
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR_SRC = fileURLToPath(new URL('../../../', import.meta.url));
const norm = (p) => p.replaceAll('\\', '/');

const semuaSumber = (dir, hasil = []) => {
  for (const nama of readdirSync(dir)) {
    const p = join(dir, nama);
    if (statSync(p).isDirectory()) semuaSumber(p, hasil);
    else if (/\.jsx$/.test(nama)) hasil.push(p);
  }
  return hasil;
};

// Baris teks dialog hapus/konfirmasi yang melanggar: kalimat "Apakah Anda yakin ...", kata "Anda" pada kalimat tanya
// konfirmasi, atau spasi sebelum "?" pada teks JSX (bukan operator `?`/`??`/`?.` dan bukan ternari).
const PELANGGARAN = [
  /Apakah\s+Anda/,
  /\bAnda\s+yakin/,
  /^[^{}<>=()]*[A-Za-zÀ-ÿ] \?\s*$/,
];
const buangKomentar = (baris) => baris.replace(/(?<!:)\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
export const barisMelanggar = (baris) => PELANGGARAN.some((p) => p.test(buangKomentar(baris)));

const RUANG_LINGKUP = ['views/apps/admin-sekolah', 'apps/admin-sekolah'];

describe('teks dialog hapus dan konfirmasi admin sekolah', () => {
  it('tidak ada "Apakah Anda yakin" dan tidak ada spasi sebelum tanda tanya pada teks JSX', () => {
    const temuan = [];
    for (const rel of RUANG_LINGKUP) {
      for (const berkas of semuaSumber(join(AKAR_SRC, rel))) {
        readFileSync(berkas, 'utf8').split('\n').forEach((baris, i) => {
          if (barisMelanggar(baris)) temuan.push(`${norm(berkas).replace(norm(AKAR_SRC), 'src/')}:${i + 1}: ${baris.trim()}`);
        });
      }
    }
    assert.deepEqual(temuan, []);
  });

  it('kontrol positif: pemindai menandai kalimat lama dan membiarkan kalimat baku dan operator', () => {
    assert.equal(barisMelanggar('                    Apakah Anda yakin ingin menghapus data prestasi Institusi ?'), true);
    assert.equal(barisMelanggar('            Apakah Anda yakin ingin menghapus Subkategori pegawai?'), true);
    assert.equal(barisMelanggar('            Anda yakin ingin keluar?'), true);
    assert.equal(barisMelanggar('            Hapus data prestasi siswa ini ?'), true);
    assert.equal(barisMelanggar('            Hapus data prestasi institusi ini?'), false);
    assert.equal(barisMelanggar('  const a = b ? c : d;'), false);
    assert.equal(barisMelanggar("  return data?.nama ?? '';"), false);
    assert.equal(barisMelanggar("  // Apakah ada perubahan? tidak ada ?"), false);
  });

  it('dialog hapus prestasi institusi berbunyi "Hapus data prestasi institusi ini?"', () => {
    const s = readFileSync(join(AKAR_SRC, 'views/apps/admin-sekolah/prestasi-madrasah/PrestasiMadrasahList.jsx'), 'utf8');
    assert.match(s, /^\s*Hapus data prestasi institusi ini\?\s*$/m);
    assert.doesNotMatch(s, /Institusi \?/);
  });
});
