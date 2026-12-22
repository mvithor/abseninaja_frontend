// Kontrak hasil rekaman (dibaca penulis aplikasi demo) dan penulisannya ke <keluar>/rekaman dan <keluar>/berkas.

import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fiturDari as fiturHeader, kueriTernormal } from '../../src/demo/kunci.js';
import { klaimRekaman, saring, saringTeks } from './saring.mjs';
import { samarkanSurel } from './zip.mjs';

export const VERSI = 1;
export const WAKTU_REKAM = '2026-12-16T10:30:00+07:00';

/** Status yang layak diputar ulang. 401, 429, dan 5xx menandakan masalah saat merekam, bukan isi layar. */
export const statusDisimpan = (status) => (status >= 200 && status < 300) || [400, 403, 404, 409, 422].includes(status);

/** Query dengan urutan baku; sama persis dengan yang dipakai aplikasi demo untuk mencari jawaban. */
export const normalisasiQuery = (query) => kueriTernormal(query);

export const kunciJawaban = (metode, jalur, query) => `${metode.toUpperCase()} ${jalur}?${normalisasiQuery(query)}`;

/**
 * Kemampuan yang mengubah jawaban server untuk alamat yang sama (Beranda orang tua menyatakan bisa memilih anak).
 * Jawaban seperti ini disimpan terpisah, berbidang `fitur`; adapter memberikannya hanya kepada permintaan yang membawa
 * header itu.
 */
export const fiturDari = (tajuk) => fiturHeader(tajuk?.['x-client-features']);
const kunciSimpan = (metode, jalur, query, fitur) => `${kunciJawaban(metode, jalur, query)}${fitur ? `\n${fitur}` : ''}`;

export const adalahJson = (tipe) => /^application\/(problem\+)?json\b/i.test(tipe || '');
const adalahTeks = (tipe) => /^(text\/|application\/(json|xml|csv|javascript))/i.test(tipe || '') || /\+xml/i.test(tipe || '');

export function namaUnduhan(disposisi) {
  const teks = String(disposisi || '');
  const bintang = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(teks)?.[1];
  if (bintang) {
    try {
      return path.basename(decodeURIComponent(bintang.trim().replace(/^"|"$/g, '')));
    } catch {
      // nama tersandi rusak: pakai filename biasa
    }
  }
  const biasa = /filename\s*=\s*("([^"]*)"|[^;]+)/i.exec(teks);
  const nama = (biasa?.[2] ?? biasa?.[1] ?? '').trim();
  return nama ? path.basename(nama) : '';
}

const EKSTENSI = {
  'application/pdf': '.pdf',
  'application/zip': '.zip',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/msword': '.doc',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'text/csv': '.csv',
  'text/plain': '.txt',
};

export function namaBerkas(isi, tipe, nama = '') {
  const dasar = String(tipe || '').split(';')[0].trim().toLowerCase();
  const dariNama = /\.[A-Za-z0-9]{1,5}$/.exec(nama)?.[0]?.toLowerCase();
  return createHash('sha256').update(isi).digest('hex').slice(0, 20) + (EKSTENSI[dasar] || dariNama || '.bin');
}

/** Penampung jawaban satu peran. Rekaman kembar (metode+jalur+query) disimpan sekali. */
export class Gudang {
  constructor({ rahasia = [] } = {}) {
    this.rahasia = rahasia.filter(Boolean);
    this.jawaban = new Map();
    this.luar = new Map();
    this.berkas = new Map();
    this.ditolak = [];
  }

  punya(metode, jalur, query, fitur = '') {
    const ada = this.jawaban.get(kunciSimpan(metode, jalur, query, fitur));
    return Boolean(ada && ada.status < 300);
  }

  /** Menyimpan isi biner; null (dan dicatat) bila memuat sandi yang dipakai merekam. */
  simpanBerkas(isi, tipe, nama, asal) {
    // Templat dari server memuat baris contoh bersurel di luar domain demo.
    let buf = samarkanSurel(isi);
    if (adalahTeks(tipe)) buf = Buffer.from(saringTeks(buf.toString('utf8'), { rahasia: this.rahasia }), 'utf8');
    if (this.rahasia.some((r) => buf.includes(r))) {
      this.ditolak.push(`${asal}: berkas memuat sandi, tidak disimpan`);
      return null;
    }
    const namaSimpan = namaBerkas(buf, tipe, nama);
    this.berkas.set(namaSimpan, buf);
    return namaSimpan;
  }

  catat({ metode = 'GET', url, status, tipe = '', disposisi = '', isi, fitur = '' }) {
    const u = new URL(url);
    const query = normalisasiQuery(saringTeks(u.search, { rahasia: this.rahasia }));
    const jalur = saringTeks(u.pathname, { rahasia: this.rahasia });
    const kunci = kunciSimpan(metode, jalur, query, fitur);
    if (!statusDisimpan(status)) {
      this.ditolak.push(`${metode} ${jalur}: status ${status}, tidak disimpan`);
      return false;
    }
    const lama = this.jawaban.get(kunci);
    if (lama && (lama.status < 300 || status >= 300)) return false;
    const entri = { metode: metode.toUpperCase(), jalur, query, status, ...(fitur ? { fitur } : {}) };
    const nama = namaUnduhan(disposisi);
    let data;
    let terbaca = false;
    if (adalahJson(tipe) && !disposisi.toLowerCase().startsWith('attachment')) {
      try {
        data = JSON.parse(Buffer.from(isi).toString('utf8'));
        terbaca = true;
      } catch {
        terbaca = false;
      }
    }
    if (terbaca) {
      entri.data = saring(data, { rahasia: this.rahasia });
    } else {
      const berkas = this.simpanBerkas(isi || '', tipe, nama, `${metode} ${jalur}`);
      if (!berkas) return false;
      Object.assign(entri, { berkas, tipe: tipe.split(';')[0].trim(), nama: saringTeks(nama, { rahasia: this.rahasia }) });
    }
    this.jawaban.set(kunci, entri);
    return true;
  }

  /** Berkas di luar /api (penyaji berkas lokal atau tautan luar pada data). */
  catatLuar({ url, status, tipe = '', isi }) {
    const bersih = saringTeks(url, { rahasia: this.rahasia });
    if (status < 200 || status >= 300 || this.luar.has(bersih)) return false;
    const berkas = this.simpanBerkas(isi, tipe, new URL(url).pathname, bersih);
    if (!berkas) return false;
    this.luar.set(bersih, { url: bersih, berkas, tipe: tipe.split(';')[0].trim() });
    return true;
  }

  /** Memuat rekaman yang sudah ditulis supaya bisa ditambal; `bacaBerkas(nama)` mengembalikan isi berkas biner. */
  async muat(hasil, bacaBerkas) {
    for (const e of hasil.jawaban) this.jawaban.set(kunciSimpan(e.metode, e.jalur, e.query, e.fitur), e);
    for (const e of hasil.berkasLuar || []) this.luar.set(e.url, e);
    for (const e of [...hasil.jawaban, ...(hasil.berkasLuar || [])]) {
      if (e.berkas && !this.berkas.has(e.berkas)) this.berkas.set(e.berkas, await bacaBerkas(e.berkas));
    }
  }

  /** Mengganti teks di data jawaban; mengembalikan jumlah jawaban yang berubah. */
  gantiTeks(pola, baru) {
    let jumlah = 0;
    for (const entri of this.jawaban.values()) {
      if (entri.data === undefined) continue;
      const asli = JSON.stringify(entri.data);
      const hasil = asli.replace(pola, baru);
      if (hasil === asli) continue;
      entri.data = JSON.parse(hasil);
      jumlah += 1;
    }
    return jumlah;
  }

  /** Membuang jawaban yang cocok; mengembalikan yang dibuang. */
  buang(cocok) {
    const hilang = [];
    for (const [kunci, entri] of this.jawaban) {
      if (!cocok(entri)) continue;
      this.jawaban.delete(kunci);
      hilang.push(entri);
    }
    return hilang;
  }

  daftarJawaban() {
    return [...this.jawaban.keys()].sort().map((k) => this.jawaban.get(k));
  }

  hasil({ peran, login, loginMobile }) {
    const bagianLogin = (l) => ({
      email: l.email,
      badan: saring(l.badan, { rahasia: this.rahasia }),
      klaim: klaimRekaman(l.badan?.accessToken, { rahasia: this.rahasia }),
    });
    const hasil = {
      versi: VERSI,
      peran,
      waktu: WAKTU_REKAM,
      login: bagianLogin(login),
      jawaban: this.daftarJawaban(),
    };
    if (loginMobile) hasil.loginMobile = bagianLogin(loginMobile);
    if (this.luar.size) hasil.berkasLuar = [...this.luar.keys()].sort().map((k) => this.luar.get(k));
    return hasil;
  }
}

const berkasDirujuk = (hasil) => [...(hasil?.jawaban || []), ...(hasil?.berkasLuar || [])].map((e) => e.berkas).filter(Boolean);

async function bacaRekaman(dirRekaman) {
  if (!existsSync(dirRekaman)) return [];
  const nama = (await readdir(dirRekaman)).filter((n) => n.endsWith('.json'));
  return Promise.all(nama.map(async (n) => JSON.parse(await readFile(path.join(dirRekaman, n), 'utf8'))));
}

/**
 * Menulis hasil satu peran. Berkas biner lama milik peran ini yang tidak dirujuk peran mana pun lagi ikut dibuang; berkas
 * lain di folder berkas tidak disentuh.
 */
export async function tulisPeran(dirKeluar, hasil, berkas) {
  if (!/^[a-z0-9-]+$/.test(hasil.peran)) throw new Error(`Nama peran tidak sah: ${hasil.peran}`);
  const dirRekaman = path.join(dirKeluar, 'rekaman');
  const dirBerkas = path.join(dirKeluar, 'berkas');
  await mkdir(dirRekaman, { recursive: true });
  await mkdir(dirBerkas, { recursive: true });
  const tujuan = path.join(dirRekaman, `${hasil.peran}.json`);
  const lama = existsSync(tujuan) ? berkasDirujuk(JSON.parse(await readFile(tujuan, 'utf8'))) : [];
  for (const nama of new Set(berkasDirujuk(hasil))) {
    const isi = berkas.get(nama);
    if (isi) await writeFile(path.join(dirBerkas, nama), isi);
  }
  await writeFile(tujuan, `${JSON.stringify(hasil)}\n`);
  const dipakai = new Set((await bacaRekaman(dirRekaman)).flatMap(berkasDirujuk));
  for (const nama of lama) {
    if (!dipakai.has(nama) && path.basename(nama) === nama) await rm(path.join(dirBerkas, nama), { force: true });
  }
  return tujuan;
}
