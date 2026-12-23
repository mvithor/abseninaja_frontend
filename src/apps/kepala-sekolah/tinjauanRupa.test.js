// Temuan tinjauan: angka "Pegawai hadir" harus sama dengan isi daftarnya, setiap kelas rancangan yang dipakai halaman
// harus diimpor CSS-nya oleh halaman itu (rute dimuat malas), dan avatar inisial sebaris dengan nama.
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { saringRekap } from '../presensi-pegawai/aturanPresensi.js';
import { susunHadirPegawai } from './aturanRekapPegawai.js';

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const baca = (berkas) => readFileSync(berkas, 'utf8');
const DESAIN = path.join(SRC, 'apps/kepala-sekolah/desain');

function cariBerkas(dari, spek) {
  let dasar = null;
  if (spek.startsWith('src/')) dasar = path.join(SRC, spek.slice(4));
  else if (spek.startsWith('.')) dasar = path.resolve(path.dirname(dari), spek);
  if (!dasar) return null;
  return ['', '.js', '.jsx', '/index.js', '/index.jsx'].map((akhiran) => dasar + akhiran)
    .find((calon) => existsSync(calon) && statSync(calon).isFile()) ?? null;
}

function jangkauan(akar) {
  const lihat = new Set();
  const antre = [akar];
  while (antre.length) {
    const berkas = antre.pop();
    if (lihat.has(berkas)) continue;
    lihat.add(berkas);
    if (berkas.endsWith('.css')) continue;
    for (const [, spek] of baca(berkas).matchAll(/(?:from\s+|import\s+|import\()\s*['"]([^'"]+)['"]/g)) {
      const tujuan = cariBerkas(berkas, spek);
      if (tujuan) antre.push(tujuan);
    }
  }
  return [...lihat];
}

const PEMILIK = new Map();
for (const nama of readdirSync(DESAIN).filter((n) => n.endsWith('.css'))) {
  for (const [, kelas] of baca(path.join(DESAIN, nama)).matchAll(/\.([a-z][a-z0-9]*-[a-z0-9-]+)/g)) {
    if (!PEMILIK.has(kelas)) PEMILIK.set(kelas, new Set());
    PEMILIK.get(kelas).add(nama);
  }
}

const HALAMAN = [
  'views/dashboard/KepalaSekolah.jsx', 'views/apps/kepala-sekolah/KehadiranMuridPage.jsx',
  'views/apps/kepala-sekolah/SesiMengajarPage.jsx', 'views/apps/kepala-sekolah/MuridPerluPerhatianPage.jsx',
  'views/apps/kepala-sekolah/KinerjaGuruPage.jsx', 'views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx',
  'views/apps/kepala-sekolah/PmbPage.jsx', 'views/apps/kepala-sekolah/BantuanPage.jsx',
];

describe('CSS rancangan diimpor oleh halaman yang memakainya', () => {
  for (const halaman of HALAMAN) {
    it(halaman, () => {
      const berkas = jangkauan(path.join(SRC, halaman));
      const css = new Set(berkas.filter((b) => b.endsWith('.css')).map((b) => path.basename(b)));
      const kurang = [];
      for (const b of berkas.filter((f) => f.endsWith('.jsx') && f.includes('apps/kepala-sekolah'))) {
        for (const [, biasa, templat] of baca(b).matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
          for (const [kelas] of (biasa ?? templat).matchAll(/[a-z][a-z0-9]*-[a-z0-9-]+/g)) {
            const pemilik = PEMILIK.get(kelas);
            if (pemilik && ![...pemilik].some((n) => css.has(n))) kurang.push(`${kelas} (${[...pemilik]}) di ${path.basename(b)}`);
          }
        }
      }
      assert.deepEqual([...new Set(kurang)], []);
    });
  }
});

describe('"Pegawai hadir": jumlah sama dengan isi daftar', () => {
  const daftar = [
    { status: 'HADIR', nama: 'a' }, { status: 'TERLAMBAT', nama: 'b' }, { status: 'IZIN', nama: 'c' }, { status: 'HADIR', nama: 'd' },
  ];
  it('saringan MASUK memuat hadir dan terlambat, sebanyak angka di kartunya', () => {
    const tersaring = saringRekap(daftar, { status: 'MASUK' });
    assert.deepEqual(tersaring.map((b) => b.nama), ['a', 'b', 'd']);
    assert.equal(tersaring.length, susunHadirPegawai({ HADIR: 2, TERLAMBAT: 1, total: 4 }).hadir);
  });
  it('tombol kartu memakai saringan itu dan pilihannya ada di daftar status', () => {
    assert.match(baca(path.join(SRC, 'apps/kepala-sekolah/RingkasanPegawai.jsx')), /alih\('MASUK'\)/);
    assert.match(baca(path.join(SRC, 'views/apps/kepala-sekolah/kehadiran-pegawai/KehadiranPegawai.jsx')), /\['MASUK', 'Hadir, termasuk terlambat'\]/);
  });
});

describe('avatar inisial sebaris dengan nama di keempat tab Kinerja Guru', () => {
  it('Peringkat: avatar sebaris dengan nama, mapel atau status di bawah nama, bukan di bawah avatar', () => {
    const isi = baca(path.join(SRC, 'views/apps/kepala-sekolah/kinerja-guru/TabPeringkat.jsx'));
    assert.match(isi, /<span className="who" role="cell">\s*<span className="ph-av" aria-hidden="true">\{inisialNama\(b\.nama\)\}<\/span>\s*<span>\s*<b title=\{b\.nama\}>\{b\.nama\}<\/b>/);
    // Mapel hanya di bawah nama guru yang terperingkat (rancangan: yang lain memakai tag status).
    assert.match(isi, /b\.status === 'terperingkat' \? b\.mapel && <small>\{b\.mapel\}<\/small> : <SelStatus baris=\{b\} \/>/);
  });
});

describe('390 px: kendali di kepala tab membungkus', () => {
  it('aturan sebaris hanya untuk layar lebar', () => {
    const css = baca(path.join(DESAIN, 'kg-tabel.css'));
    const sempit = css.slice(css.indexOf('@media (max-width:600px)'));
    assert.match(sempit, /\.kg-ctl[^{]*\{[^}]*flex-wrap:wrap/);
    assert.match(sempit, /\.kx-ct[^{]*\{[^}]*flex-wrap:wrap/);
  });
});

describe('kh.css: aturan desktop tabel kelas sebelum aturan ponsel', () => {
  it('padding desktop tidak menimpa padding ponsel', () => {
    const css = baca(path.join(DESAIN, 'kh.css'));
    const ponsel = css.indexOf('@media (max-width:720px)');
    const desktop = [...css.matchAll(/\.kp \.kh-tb t[hd]\{[^}]*padding:0 20px[^}]*\}/g)].map((c) => c.index);
    assert.ok(desktop.length >= 2);
    desktop.forEach((i) => assert.ok(i < ponsel, 'aturan desktop harus mendahului @media ponsel'));
  });
});
