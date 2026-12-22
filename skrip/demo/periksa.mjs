// Pemeriksa hasil rekaman. GAGAL bila ada JWT, hash bcrypt, kunci sandi/refreshToken berisi nilai, atau nama sekolah lama;
// sekaligus melaporkan domain surel dan nomor telepon yang muncul.
// Jalankan sendiri: node skrip/demo/periksa.mjs [folder berisi rekaman/ dan berkas/, bawaan src/demo]

import { existsSync } from 'node:fs';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ekstrakTeks } from './ekstrak.mjs';
import {
  DIHAPUS, POLA_TANDA_URL, POLA_TANGGAL_ISO, TOKEN_DIHAPUS, bentukRahasia, kunciRahasia, kunciToken,
} from './saring.mjs';

const POLA_TERLARANG = [
  ['JWT', /eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\./],
  ['hash bcrypt', /\$2[abxy]\$/],
  ['hash argon2/scrypt', /\$(?:argon2(?:id|i|d)|scrypt)\$/],
  ['kunci privat', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['nama sekolah lama (Tunas Cendekia)', /tunas[\s._-]*cendekia/i],
];
const NILAI_AMAN = new Set(['', DIHAPUS, TOKEN_DIHAPUS]);

export function periksaTeks(teks, letak, { rahasia = [] } = {}) {
  const temuan = POLA_TERLARANG.filter(([, pola]) => pola.test(teks)).map(([jenis]) => ({ jenis, letak }));
  if (bentukRahasia(rahasia).some((r) => teks.includes(r))) temuan.push({ jenis: 'sandi yang dipakai merekam', letak });
  if ([...teks.matchAll(POLA_TANDA_URL)].some((m) => !NILAI_AMAN.has(m[2]))) temuan.push({ jenis: 'tanda tangan URL', letak });
  return temuan;
}

/** Temuan pada nilai JSON; hanya jenis dan letak, nilainya tidak pernah disertakan. */
export function periksaNilai(nilai, letak = '$', opsi = {}, kunci = '') {
  if (typeof nilai === 'string') {
    const temuan = periksaTeks(nilai, letak, opsi);
    // Aturan kunci sama persis dengan penyaring.
    if ((kunciToken(kunci) || kunciRahasia(kunci)) && !NILAI_AMAN.has(nilai) && !POLA_TANGGAL_ISO.test(nilai)) {
      temuan.push({ jenis: `kunci "${kunci}" berisi nilai`, letak });
    }
    return temuan;
  }
  if (Array.isArray(nilai)) return nilai.flatMap((v, i) => periksaNilai(v, `${letak}[${i}]`, opsi, kunci));
  if (nilai && typeof nilai === 'object') {
    return Object.entries(nilai).flatMap(([k, v]) => [
      ...periksaTeks(k, letak, opsi),
      ...periksaNilai(v, `${letak}.${k}`, opsi, k),
    ]);
  }
  return [];
}

export function kumpulkanKontak(teks, kontak = { domain: new Set(), telepon: new Set() }) {
  for (const [, domain] of teks.matchAll(/[A-Za-z0-9._+-]+@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g)) {
    if (!/\.(png|jpe?g|webp|svg|gif)$/i.test(domain)) kontak.domain.add(domain.toLowerCase());
  }
  for (const [nomor] of teks.matchAll(/(?<![\w.-])(?:\+62|62|0)8\d{2}[- ]?\d{3,4}[- ]?\d{2,5}(?![\w-])/g)) kontak.telepon.add(nomor);
  for (const [nomor] of teks.matchAll(/\(0\d{2,3}\)[ ]?\d{3}[ -]?\d{3,5}(?!\d)/g)) kontak.telepon.add(nomor);
  return kontak;
}

export async function periksaHasil(dir, opsi = {}) {
  const temuan = [];
  const takDiperiksa = [];
  const kontak = { domain: new Set(), telepon: new Set() };
  let ukuran = 0;
  let jumlahBerkas = 0;
  for (const sub of ['rekaman', 'berkas']) {
    const folder = path.join(dir, sub);
    if (!existsSync(folder)) continue;
    for (const nama of (await readdir(folder)).sort()) {
      const jalur = path.join(folder, nama);
      if (!(await stat(jalur)).isFile()) continue;
      const isi = await readFile(jalur);
      ukuran += isi.length;
      jumlahBerkas += 1;
      const letak = `${sub}/${nama}`;
      if (sub === 'rekaman' && nama.endsWith('.json')) {
        let json;
        try {
          json = JSON.parse(isi.toString('utf8'));
        } catch {
          temuan.push({ jenis: 'JSON rusak', letak });
          continue;
        }
        temuan.push(...periksaNilai(json, letak, opsi));
        kumpulkanKontak(isi.toString('utf8'), kontak);
      } else {
        const { teks, diperiksa } = ekstrakTeks(isi);
        if (!diperiksa) takDiperiksa.push(letak);
        temuan.push(...periksaTeks(teks, letak, opsi));
        kumpulkanKontak(teks, kontak);
      }
    }
  }
  if (jumlahBerkas === 0) temuan.push({ jenis: 'tidak ada hasil yang diperiksa', letak: dir });
  // Situs demo hanya boleh memuat alamat di domain contoh (dijaga juga oleh src/demo/rekamanBersih.test.js).
  for (const d of kontak.domain) {
    if (!d.startsWith('demo.example')) temuan.push({ jenis: `surel di luar domain contoh (@${d})`, letak: dir });
  }
  return { temuan, takDiperiksa, ukuran, jumlahBerkas, domain: [...kontak.domain].sort(), telepon: [...kontak.telepon].sort() };
}

export function teksLaporanPeriksa(h) {
  const baris = [
    `Ukuran hasil: ${(h.ukuran / 1024).toFixed(1)} KiB dalam ${h.jumlahBerkas} berkas.`,
    `Domain surel: ${h.domain.join(', ') || '(tidak ada)'}`,
    `Nomor telepon (${h.telepon.length}): ${h.telepon.slice(0, 40).join(', ') || '(tidak ada)'}${h.telepon.length > 40 ? ', ...' : ''}`,
    `Isi tidak terbaca (gambar/biner, periksa mata): ${h.takDiperiksa.length}`,
  ];
  if (h.temuan.length === 0) baris.push('PEMERIKSA: LULUS');
  else {
    baris.push(`PEMERIKSA: GAGAL, ${h.temuan.length} temuan. JANGAN dikomit.`);
    for (const t of h.temuan.slice(0, 50)) baris.push(`  - ${t.jenis} di ${t.letak}`);
  }
  return baris.join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hasil = await periksaHasil(path.resolve(process.argv[2] || 'src/demo'));
  console.log(teksLaporanPeriksa(hasil));
  process.exitCode = hasil.temuan.length ? 1 : 0;
}
