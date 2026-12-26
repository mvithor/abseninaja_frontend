// Argumen perekam, daftar peran (src/demo/peran.json), dan daftar cerita (src/demo/cerita.json).

import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

/** Urutan rekam yang diminta pemilik; peran lain menyusul menurut urutan di berkas. */
export const PRIORITAS = ['kepala-sekolah', 'admin-sekolah', 'guru', 'waka-kurikulum', 'guru-bk', 'guru-piket', 'wali', 'admin-ppdb', 'kantin'];
export const CABANG_APLIKASI = 'mvithor/web-demo-v2';

const bukaRumah = (p) => (p?.startsWith('~/') ? path.join(os.homedir(), p.slice(2)) : p);

export function bacaArgumen(argv, env = process.env) {
  const { values } = parseArgs({
    args: argv,
    options: {
      akun: { type: 'string' },
      peran: { type: 'string', multiple: true },
      'akun-peran': { type: 'string', multiple: true },
      'daftar-peran': { type: 'string' },
      cerita: { type: 'string' },
      keluar: { type: 'string' },
      laporan: { type: 'string' },
      playwright: { type: 'string' },
      port: { type: 'string', default: '5190' },
      'batas-menit': { type: 'string', default: '45' },
      tampil: { type: 'boolean', default: false },
      'izinkan-identitas-lama': { type: 'boolean', default: false },
    },
  });
  if (!values.akun) throw new Error('--akun <jalur akun.txt> wajib diisi.');
  const playwright = values.playwright || env.PLAYWRIGHT_DIR;
  if (!playwright) throw new Error('Lokasi paket playwright wajib: PLAYWRIGHT_DIR=<.../node_modules/playwright> atau --playwright.');
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 1024 || [5173, 5174, 5175, 5135, 5136].includes(port)) {
    throw new Error('--port harus angka selain 5173, 5174, 5175, 5135, dan 5136.');
  }
  const batasMenit = Number(values['batas-menit']);
  if (!(batasMenit > 0)) throw new Error('--batas-menit harus angka positif.');
  const akunPeran = new Map((values['akun-peran'] || []).map((s) => {
    const [peran, akun] = s.split('=');
    if (!peran || !akun) throw new Error('--akun-peran berbentuk peran=nama.akun');
    return [peran, akun];
  }));
  return {
    akun: bukaRumah(values.akun),
    peran: (values.peran || []).flatMap((p) => p.split(',')).filter(Boolean),
    akunPeran,
    daftarPeran: bukaRumah(values['daftar-peran']),
    cerita: bukaRumah(values.cerita),
    keluar: bukaRumah(values.keluar),
    laporan: bukaRumah(values.laporan),
    playwright: bukaRumah(playwright),
    port,
    batasMenit,
    tampil: values.tampil,
    izinkanIdentitasLama: values['izinkan-identitas-lama'],
  };
}

/** Isi src/demo/<nama>: jalur pilihan, pohon kerja, atau yang sudah dikomit di cabang aplikasi. null bila belum ada. */
export async function bacaBerkasDemo(akar, nama, pilihan) {
  const jalur = pilihan || path.join(akar, 'src/demo', nama);
  if (existsSync(jalur)) return { isi: JSON.parse(await readFile(jalur, 'utf8')), sumber: jalur };
  if (pilihan) throw new Error(`Berkas tidak ditemukan: ${pilihan}`);
  let teks;
  try {
    teks = execFileSync('git', ['show', `${CABANG_APLIKASI}:src/demo/${nama}`], { cwd: akar, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
  return { isi: JSON.parse(teks), sumber: `git ${CABANG_APLIKASI}:src/demo/${nama}` };
}

/** Daftar peran yang sah, diurutkan. Super admin tidak pernah direkam. `pilih` kosong berarti semua. */
export function susunPeran(daftar, pilih = [], akunPeran = new Map()) {
  if (!Array.isArray(daftar)) throw new Error('peran.json harus berupa array.');
  const sah = daftar.map((p) => {
    if (!/^[a-z0-9-]+$/.test(p?.peran || '')) throw new Error('Setiap entri peran.json wajib punya "peran" berhuruf kecil, angka, atau tanda hubung.');
    const masuk = p.masuk || '/login';
    if (!masuk.startsWith('/') || masuk.startsWith('//')) throw new Error(`"masuk" peran ${p.peran} harus jalur web.`);
    return { peran: p.peran, akun: akunPeran.get(p.peran) || p.akun || '', masuk };
  }).filter((p) => !/super-?admin/.test(p.peran) && !/^super-?admin(@|$)/i.test(p.akun));
  const tidakDikenal = pilih.filter((x) => !sah.some((p) => p.peran === x));
  if (tidakDikenal.length) throw new Error(`Peran tidak ada di daftar: ${tidakDikenal.join(', ')}`);
  const nomor = (p) => (PRIORITAS.includes(p.peran) ? PRIORITAS.indexOf(p.peran) : PRIORITAS.length);
  return sah.filter((p) => !pilih.length || pilih.includes(p.peran)).sort((a, b) => nomor(a) - nomor(b));
}

/** Cerita milik satu peran; entri tanpa jalur /dashboard dilewati. */
export function ceritaPeran(daftar, peran) {
  if (!Array.isArray(daftar)) return [];
  return daftar.filter((c) => c?.peran === peran && typeof c.jalur === 'string' && c.jalur.startsWith('/dashboard/'));
}
