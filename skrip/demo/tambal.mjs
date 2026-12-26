// Menambal rekaman yang sudah ada tanpa menjelajah ulang: membuang jawaban gagal buatan perekam, lalu mengambil yang
// masih kurang (rute wajib, susulan, dan daftar dari --rute). Hanya GET.
//   node skrip/demo/tambal.mjs --akun <akun.txt> --peran <a,b> [--rute <berkas berisi satu "/api/v1/...?query" per baris>]

import { Buffer } from 'node:buffer';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buatPenyunting, cariSurel, uraiAkun } from './akun.mjs';
import { Gudang, tulisPeran } from './format.mjs';
import { ORIGIN_CORS } from './jaringan.mjs';
import { bacaBerkasDemo, ceritaPeran, susunPeran } from './konfigurasi.mjs';
import { periksaHasil, teksLaporanPeriksa } from './periksa.mjs';
import { ambilLangsung, lengkapiSusulan, lengkapiWajib, periksaJamServer } from './rekam.mjs';
import { daftarTanggal, varianGagal } from './varian.mjs';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const API = 'http://localhost:5135';

/** Pengganti `context.request` Playwright: tambal tidak membutuhkan peramban. */
const context = {
  request: {
    get: async (alamat, { headers, timeout = 30_000 } = {}) => {
      const r = await fetch(alamat, { headers, redirect: 'manual', signal: AbortSignal.timeout(timeout) });
      const isi = Buffer.from(await r.arrayBuffer());
      return { status: () => r.status, headers: () => Object.fromEntries(r.headers), body: async () => isi };
    },
  },
};

async function masuk(jalur, email, sandi) {
  const r = await fetch(`${API}${jalur}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN_CORS },
    body: JSON.stringify({ email, password: sandi, deviceId: jalur.includes('/mobile/') ? 'perekam-demo-mobile' : 'perekam-demo' }),
    // Pengalihan tidak diikuti: badan berisi sandi tidak boleh dikirim ulang ke alamat lain.
    redirect: 'manual',
    signal: AbortSignal.timeout(30_000),
  });
  const badan = await r.json().catch(() => ({}));
  if (!r.ok || !badan.accessToken) throw new Error(`Masuk ditolak (status ${r.status}).`);
  return badan.accessToken;
}

const { values } = parseArgs({ options: { akun: { type: 'string' }, peran: { type: 'string' }, rute: { type: 'string' } } });
let sunting = buatPenyunting();
try {
  if (!values.akun || !values.peran) throw new Error('--akun dan --peran wajib diisi.');
  const akun = uraiAkun(await readFile(values.akun, 'utf8'));
  sunting = buatPenyunting([akun.sandi]);
  const log = (teks) => console.log(sunting(teks));
  const daftar = await bacaBerkasDemo(AKAR, 'peran.json');
  const cerita = await bacaBerkasDemo(AKAR, 'cerita.json');
  const ruteTambahan = values.rute ? (await readFile(values.rute, 'utf8')).split('\n').map((b) => b.trim()).filter((b) => /^\/api\/v\d+\//.test(b)) : [];
  const dirKeluar = path.join(AKAR, 'src/demo');

  for (const entri of susunPeran(daftar.isi, values.peran.split(','), new Map())) {
    log(`\n== ${entri.peran}`);
    const lama = JSON.parse(await readFile(path.join(dirKeluar, 'rekaman', `${entri.peran}.json`), 'utf8'));
    const gudang = new Gudang({ rahasia: [akun.sandi] });
    await gudang.muat(lama, (nama) => readFile(path.join(dirKeluar, 'berkas', nama)));
    const sebelum = gudang.jawaban.size;
    const dibuang = gudang.buang(varianGagal);
    log(`  dibuang: ${dibuang.length} jawaban gagal buatan perekam`);

    const email = cariSurel(akun, entri.akun);
    const token = await masuk('/api/v1/login', email, akun.sandi);
    periksaJamServer(token);
    const akses = `Bearer ${token}`;
    const tajuk = new Map();
    if (entri.masuk.startsWith('/wali')) {
      const mobile = await masuk('/api/v1/mobile/auth/login', email, akun.sandi);
      tajuk.set(`${API}/api/v1/mobile/wali-siswa/x`, { authorization: `Bearer ${mobile}` });
    }
    const jaringan = { tajuk, terputus: false };
    const tanggal = daftarTanggal(ceritaPeran(cerita?.isi, entri.peran).map((c) => c.tanggal));
    await lengkapiWajib({ context, gudang, jaringan, log, peran: entri.peran, otorisasi: akses });
    await lengkapiSusulan({ context, gudang, jaringan, tanggal, akses, log, tenggat: Date.now() + 15 * 60_000 });
    let tambahan = 0;
    for (const rute of ruteTambahan) {
      const u = new URL(`${API}${rute}`);
      const mobile = u.pathname.startsWith('/api/v1/mobile/') ? tajuk.values().next().value : null;
      if (await ambilLangsung({ context, gudang, jaringan }, u.toString(), mobile || { authorization: akses }, { hanyaBerhasil: true })) tambahan += 1;
    }
    if (values.rute) log(`  dari --rute: ${tambahan} dari ${ruteTambahan.length}`);
    if (jaringan.terputus) throw new Error('Server perekam terputus; rekaman tidak diubah.');
    // Sisa nama sekolah lama di data tanam backend (bukan identitas sekolah, yang diperiksa saat merekam).
    const diganti = gudang.gantiTeks(/SMP Tunas Cendekia/g, 'SMP Demo Abseninaja');
    if (diganti) log(`  nama sekolah lama diganti pada ${diganti} jawaban (laporkan ke penanam data)`);

    const hasil = { ...lama, jawaban: gudang.daftarJawaban() };
    if (gudang.luar.size) hasil.berkasLuar = [...gudang.luar.keys()].sort().map((k) => gudang.luar.get(k));
    await tulisPeran(dirKeluar, hasil, gudang.berkas);
    log(`  jawaban: ${sebelum} -> ${gudang.jawaban.size}`);
  }
  const periksa = await periksaHasil(dirKeluar, { rahasia: [akun.sandi] });
  log(teksLaporanPeriksa(periksa));
  process.exitCode = periksa.temuan.length ? 1 : 0;
} catch (e) {
  console.error(`Tambal berhenti: ${sunting(String(e.message).split('\n')[0])}`);
  process.exitCode = 1;
}
