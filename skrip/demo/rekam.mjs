// Perekam web demo statis. Satu perintah untuk semua peran:
//   PLAYWRIGHT_DIR=<.../node_modules/playwright> node skrip/demo/rekam.mjs --akun <akun.txt>
// Syarat: server perekam :5135 sudah menyala dengan jam 16 Des 2026. Perekam hanya membaca (lihat jaringan.mjs).

import { existsSync, realpathSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buatPenyunting, cariSurel, uraiAkun } from './akun.mjs';
import { Gudang, WAKTU_REKAM, fiturDari, tulisPeran } from './format.mjs';
import { ORIGIN_CORS, adalahTerputus, alamatPerekam, pasangJaringan } from './jaringan.mjs';
import { buatPenjelajah } from './jelajah.mjs';
import { bacaArgumen, bacaBerkasDemo, ceritaPeran, susunPeran } from './konfigurasi.mjs';
import { layarTurunan } from './menu.mjs';
import { periksaHasil, teksLaporanPeriksa } from './periksa.mjs';
import { isiJwt } from './saring.mjs';
import { susulan, tajukUntuk } from './susulan.mjs';
import { BERKAS_TETAP, HARI_INI, buatVarian, daftarTanggal, tautanBerkas } from './varian.mjs';
import { ruteWajib, TAJUK_ANAK, ruteWajibPilihAnak } from './wajib.mjs';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PORT_API = 5135;
const API = `http://localhost:${PORT_API}`;
const MAKS_VARIAN_PER_RUTE = 60;
const MAKS_VARIAN = 1500;
const MAKS_WAJIB = 700;

/** Membuang proxy `vite.config.js` (`/api` ke backend lain): `server.proxy: {}` saja digabung dengan isinya. */
export const tanpaProxy = {
  name: 'rekam-demo-tanpa-proxy',
  config(konfigurasi) {
    if (konfigurasi.server) delete konfigurasi.server.proxy;
  },
};

export async function nyalakanWeb(port) {
  process.env.VITE_API_URL = API;
  // Web perekam harus web biasa, walaupun cangkang pemanggil menyetel mode demo.
  process.env.VITE_DEMO = '';
  process.env.VITE_SENTRY_DSN = '';
  const { createServer } = await import('vite');
  const cache = await mkdtemp(path.join(os.tmpdir(), 'rekam-demo-vite-'));
  const server = await createServer({
    root: AKAR,
    configFile: path.join(AKAR, 'vite.config.js'),
    configLoader: 'runner',
    cacheDir: cache,
    logLevel: 'error',
    plugins: [tanpaProxy],
    // Semua dependensi dipaketkan di awal supaya Vite tidak memuat ulang halaman di tengah rekaman.
    optimizeDeps: { entries: ['index.html', 'src/**/*.jsx'] },
    server: {
      port,
      strictPort: true,
      host: 'localhost',
      hmr: false,
      fs: { allow: [AKAR, realpathSync(path.join(AKAR, 'node_modules')), cache] },
    },
  });
  await server.listen();
  return async () => {
    await server.close();
    await rm(cache, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  };
}

/** Jam peramban = waktu rekam. Dipasang sebelum halaman pertama. */
export async function pasangJam(context) {
  await context.clock.install({ time: new Date(WAKTU_REKAM) });
}

export async function masuk({ page, jaringan, asalWeb, jalur, email, sandi, wali }) {
  jaringan.login = null;
  jaringan.loginMobile = null;
  await page.goto(`${asalWeb}${jalur}`, { waitUntil: 'load', timeout: 180_000 });
  await page.locator('#email').fill(email, { timeout: 120_000 });
  try {
    await page.locator('#password').fill(sandi, { timeout: 10_000 });
  } catch {
    // Pesan asli Playwright memuat nilai yang diisikan, jadi tidak diteruskan.
    throw new Error('Isian sandi di halaman masuk tidak bisa diisi.');
  }
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  const batas = Date.now() + 60_000;
  while (!jaringan.login && Date.now() < batas) await page.waitForTimeout(200);
  const login = jaringan.login;
  if (!login) throw new Error('Tidak ada jawaban masuk dari server perekam.');
  if (login.status !== 200 || !login.badan?.accessToken) {
    throw new Error(`Masuk ditolak (status ${login.status}): ${login.badan?.msg || login.badan?.message || 'tanpa pesan'}`);
  }
  await page.waitForURL(/\/dashboard\//, { timeout: 60_000 });
  if (wali) {
    const akhir = Date.now() + 25_000;
    while (!jaringan.loginMobile && Date.now() < akhir) await page.waitForTimeout(200);
  }
  await jaringan.tunggu(1000, 30_000);
}

/** Server harus berjam 16 Des 2026; jam peramban disamakan dengan jam terbit token. */
export function periksaJamServer(token) {
  const iat = isiJwt(token)?.iat;
  if (!iat) return null;
  const wib = new Date((iat + 7 * 3600) * 1000).toISOString();
  if (wib.slice(0, 10) !== HARI_INI) {
    throw new Error(`Server perekam tidak berjam ${HARI_INI} (token terbit ${wib.slice(0, 16)} WIB). Nyalakan ulang dengan server.sh.`);
  }
  if (wib.slice(11, 13) >= '15') throw new Error(`Jam server perekam sudah ${wib.slice(11, 16)} WIB (alpa otomatis 15.20). Nyalakan ulang.`);
  return iat;
}

async function samakanJam(page, token) {
  const iat = periksaJamServer(token);
  if (iat) await page.clock.setSystemTime(new Date(iat * 1000));
}

/** Mengambil GET langsung (di luar peramban) dengan tajuk yang sama seperti permintaan layar. */
export async function ambilLangsung({ context, gudang, jaringan }, alamat, tajukMinta, { hanyaBerhasil = false } = {}) {
  // Permintaan ini di luar penjaga peramban, jadi alamatnya diperiksa di sini sebelum token dikirim.
  if (!alamatPerekam(alamat, PORT_API)) return false;
  const u = new URL(alamat);
  const fitur = fiturDari(tajukMinta);
  if (jaringan.terputus || gudang.punya('GET', u.pathname, u.search, fitur)) return false;
  try {
    let jawab;
    // Unduhan PDF dibatasi laju: tunggu sesuai jawaban server, lalu coba lagi.
    for (let coba = 0; ; coba += 1) {
      jawab = await context.request.get(alamat, { headers: { ...tajukMinta, origin: ORIGIN_CORS }, timeout: 60_000, maxRedirects: 0 });
      if (jawab.status() !== 429 || coba >= 3) break;
      const tunggu = Math.min(Number(jawab.headers()['retry-after']) || 15, 65);
      await new Promise((selesai) => { setTimeout(selesai, tunggu * 1000); });
    }
    const tajuk = jawab.headers();
    // Alamat buatan perekam yang ditolak server bukan isi layar.
    if (hanyaBerhasil && jawab.status() >= 300) return false;
    return gudang.catat({
      url: alamat, status: jawab.status(), tipe: tajuk['content-type'] || '', disposisi: tajuk['content-disposition'] || '', isi: await jawab.body(), fitur,
    });
  } catch (e) {
    if (adalahTerputus(e.message)) jaringan.terputus = true;
    return false;
  }
}

/**
 * Rute yang wajib ada supaya simpanan tiruan demo jalan (lihat wajib.mjs). Beberapa putaran: rincian guru baru
 * diketahui dari daftar, berkas dokumen baru diketahui dari rincian. Tidak dibatasi tenggat menjelajah.
 */
export async function lengkapiWajib({ context, gudang, peran, otorisasi, log, jaringan = { tajuk: new Map() } }) {
  const alat = { context, gudang, jaringan };
  const dicoba = new Set();
  const gagal = [];
  for (let putaran = 0; putaran < 3; putaran += 1) {
    const baru = ruteWajib(peran, gudang.daftarJawaban()).filter((r) => !dicoba.has(r)).slice(0, MAKS_WAJIB);
    if (!baru.length) break;
    for (const rute of baru) {
      dicoba.add(rute);
      const u = new URL(`${API}${rute}`);
      await ambilLangsung(alat, u.toString(), { authorization: otorisasi, ...tajukUntuk(jaringan.tajuk, u.toString()) });
      if (!gudang.punya('GET', u.pathname, u.search)) gagal.push(rute);
    }
  }
  for (const rute of ruteWajibPilihAnak(gudang.daftarJawaban())) {
    dicoba.add(rute);
    const u = new URL(`${API}${rute}`);
    const tajuk = { authorization: otorisasi, ...tajukUntuk(jaringan.tajuk, u.toString()), ...TAJUK_ANAK };
    await ambilLangsung(alat, u.toString(), tajuk, { hanyaBerhasil: true });
    if (!gudang.punya('GET', u.pathname, u.search, fiturDari(TAJUK_ANAK))) gagal.push(rute);
  }
  if (dicoba.size) log(`  rute wajib: ${dicoba.size}, tanpa jawaban berhasil: ${gagal.length}`);
  return gagal;
}

/** Rincian lain dari data (riwayat, perangkat ajar, laporan per kelas, anak wali). Bertahap: satu membuka berikutnya. */
export async function lengkapiSusulan({ context, jaringan, gudang, tanggal, akses, log, tenggat }) {
  const utama = { authorization: akses };
  const alat = { context, gudang, jaringan };
  const dicoba = new Set();
  let susul = 0;
  // Riwayat membuka jurnal, jurnal membuka daftar murid.
  for (let putaran = 0; putaran < 4 && Date.now() < tenggat; putaran += 1) {
    const rute = susulan(gudang.daftarJawaban(), { tanggal }).filter((x) => !dicoba.has(x));
    if (!rute.length) break;
    for (const satu of rute) {
      if (Date.now() > tenggat) break;
      dicoba.add(satu);
      const alamat = `${API}${satu}`;
      if (await ambilLangsung(alat, alamat, { ...utama, ...tajukUntuk(jaringan.tajuk, alamat) })) susul += 1;
    }
  }
  log(`  susulan dari data: ${susul} jawaban`);
}

/** Susulan, berkas tetap, varian tanggal/bulan, dan tautan berkas. */
async function lengkapi({ context, jaringan, gudang, portals, tanggal, akses, log, tenggat }) {
  const utama = { authorization: akses };
  const alat = { context, gudang, jaringan };
  await lengkapiSusulan({ context, jaringan, gudang, tanggal, akses, log, tenggat });

  const perRute = new Map();
  let total = 0;
  for (const [alamat, tajuk] of [...jaringan.tajuk]) {
    const rute = new URL(alamat).pathname;
    for (const v of buatVarian(alamat, { tanggal })) {
      if (total >= MAKS_VARIAN || (perRute.get(rute) || 0) >= MAKS_VARIAN_PER_RUTE || Date.now() > tenggat) break;
      perRute.set(rute, (perRute.get(rute) || 0) + 1);
      total += 1;
      await ambilLangsung(alat, v, tajuk, { hanyaBerhasil: true });
    }
  }
  log(`  varian tanggal/bulan: ${total} permintaan`);
  for (const p of portals) {
    for (const rute of BERKAS_TETAP[p.key] || []) await ambilLangsung(alat, `${API}${rute}`, utama);
  }
  const { api, luar } = tautanBerkas(gudang.daftarJawaban().map((j) => j.data));
  for (const rute of api.slice(0, 80)) await ambilLangsung(alat, `${API}${rute}`, utama);
  await ambilTautanLuar({ context, gudang }, luar);
}

/** Tautan berkas dari data hanya diambil dari server perekam; host lain dicatat tanpa dihubungi. */
export async function ambilTautanLuar({ context, gudang }, luar) {
  const host = (alamat) => (URL.canParse(alamat) ? new URL(alamat).host : 'alamat rusak');
  for (const alamat of luar.filter((a) => !alamatPerekam(a))) gudang.ditolak.push(`tautan luar tidak diambil: ${host(alamat)}`);
  for (const alamat of luar.filter((a) => alamatPerekam(a)).slice(0, 80)) {
    try {
      const jawab = await context.request.get(alamat, { timeout: 15_000, maxRedirects: 0 });
      gudang.catatLuar({ url: alamat, status: jawab.status(), tipe: jawab.headers()['content-type'] || '', isi: await jawab.body() });
    } catch {
      gudang.ditolak.push(`tautan luar tidak terambil: ${host(alamat)}`);
    }
  }
}

async function rekamPeran({ peramban, arg, entri, email, sandi, cerita, dirKeluar, log }) {
  const asalWeb = `http://localhost:${arg.port}`;
  const context = await peramban.newContext({
    acceptDownloads: true, locale: 'id-ID', timezoneId: 'Asia/Jakarta', viewport: { width: 1440, height: 900 }, serviceWorkers: 'block',
  });
  const gudang = new Gudang({ rahasia: [sandi] });
  const catatan = { peran: entri.peran, status: 'gagal', layar: [], diblokir: {}, galatJaringan: [], tidakDisimpan: [] };
  const tenggat = Date.now() + arg.batasMenit * 60_000;
  let jaringan;
  // Benar sesudah jam dan identitas server diperiksa: baru sejak itu rekaman layak ditulis.
  let sah = false;
  try {
    await pasangJam(context);
    jaringan = await pasangJaringan(context, { portApi: PORT_API, portWeb: arg.port, gudang, log });
    const page = await context.newPage();
    const wali = entri.masuk.startsWith('/wali');
    const lakukanMasuk = () => masuk({ page, jaringan, asalWeb, jalur: entri.masuk, email, sandi, wali });
    await lakukanMasuk();
    const login = jaringan.login;
    const namaSekolah = String(login.badan.sekolahNama || '');
    if (/tunas\s*cendekia/i.test(namaSekolah) && !arg.izinkanIdentitasLama) {
      throw new Error('Identitas sekolah contoh belum diganti (masih nama lama). Tanam ulang dulu.');
    }
    await samakanJam(page, login.badan.accessToken);
    sah = true;
    if (wali) {
      if (!jaringan.loginMobile) log('  ! masuk mobile wali tidak terpanggil dari web');
      else if (jaringan.loginMobile.status !== 200) log(`  ! masuk mobile wali ditolak: status ${jaringan.loginMobile.status}`);
      catatan.loginMobile = jaringan.loginMobile?.status ?? 'tidak terpanggil';
    }

    const { portals, layar } = await page.evaluate(async (bolehLad) => {
      const modul = await import('/skrip/demo/menuPeramban.js');
      return modul.layarSesi(bolehLad);
    }, jaringan.pingLad);
    if (!portals.length) throw new Error('Akun ini tidak punya portal web.');
    catatan.portal = portals.map((p) => p.key);
    catatan.menu = layar.map((l) => `${l.portal}: ${l.judul} (${l.jalur})`);
    log(`  portal: ${catatan.portal.join(', ')}; ${layar.length} layar menu`);

    const ceritaSaya = ceritaPeran(cerita, entri.peran);
    const tanggal = daftarTanggal(ceritaSaya.map((c) => c.tanggal));
    const penjelajah = buatPenjelajah({
      page, asalWeb, jaringan, portals, log, tenggat, tanggal,
      turunan: () => layarTurunan(gudang.daftarJawaban()),
      masukUlang: async () => {
        await lakukanMasuk();
        await samakanJam(page, jaringan.login.badan.accessToken);
      },
    });
    catatan.layar = penjelajah.hasil;
    // Cerita dulu: itu alur yang pasti ditunjukkan, jadi tidak boleh terpotong batas waktu.
    await penjelajah.cerita(ceritaSaya);
    await penjelajah.jelajahi(layar);
    catatan.unduhan = penjelajah.jumlahUnduhan();
    catatan.wajibGagal = await lengkapiWajib({
      context, gudang, jaringan, log, peran: entri.peran, otorisasi: `Bearer ${jaringan.login.badan.accessToken}`,
    });
    await lengkapi({
      context, jaringan, gudang, portals, tanggal, log, tenggat: Math.max(tenggat, Date.now()) + 5 * 60_000,
      akses: `Bearer ${jaringan.login.badan.accessToken}`,
    });
    await fetch(`${API}/api/v1/`, { redirect: 'manual', signal: AbortSignal.timeout(10_000) }).catch(() => { jaringan.terputus = true; });
    if (jaringan.terputus) throw new Error('Server perekam terputus.');
    catatan.status = 'selesai';
  } catch (e) {
    catatan.galat = e.message.split('\n')[0];
    if (jaringan?.terputus) {
      sah = false;
      catatan.galat = `Server perekam terputus di tengah rekaman; hasil peran ini tidak disimpan. Ulangi: --peran ${entri.peran}`;
    }
    log(`  GAGAL: ${catatan.galat}`);
  } finally {
    if (jaringan) {
      catatan.diblokir = Object.fromEntries(jaringan.diblokir);
      catatan.galatJaringan = [...new Set(jaringan.galat)].slice(0, 100);
      catatan.hostLuar = [...jaringan.hostLuar];
      // Hasil sebagian hanya ditulis bila peran ini belum punya rekaman: rekaman lama yang utuh tidak ditimpa.
      if (sah && gudang.jawaban.size) {
        const hasil = gudang.hasil({ peran: entri.peran, login: jaringan.login, loginMobile: jaringan.loginMobile });
        const sudahAda = existsSync(path.join(dirKeluar, 'rekaman', `${entri.peran}.json`));
        if (catatan.status === 'selesai' || !sudahAda) {
          await tulisPeran(dirKeluar, hasil, gudang.berkas);
          catatan.hasil = hasil;
          if (catatan.status !== 'selesai') catatan.status = 'gagal (sebagian ditulis)';
        } else {
          catatan.status = 'gagal (rekaman lama dipertahankan)';
        }
        catatan.jumlahJawaban = hasil.jawaban.length;
      }
    }
    catatan.tidakDisimpan = [...new Set(gudang.ditolak)].slice(0, 100);
    await context.close().catch(() => {});
  }
  return { catatan, berkas: gudang.berkas };
}

// Dipakai juga oleh penangkap galat tingkat atas; diganti begitu sandi diketahui.
let sunting = buatPenyunting();

async function utama() {
  delete process.env.DEBUG;
  delete process.env.PWDEBUG;
  const arg = bacaArgumen(process.argv.slice(2));
  const akun = uraiAkun(await readFile(arg.akun, 'utf8'));
  sunting = buatPenyunting([akun.sandi]);
  const log = (teks) => console.log(sunting(teks));

  const daftar = await bacaBerkasDemo(AKAR, 'peran.json', arg.daftarPeran);
  if (!daftar) throw new Error('src/demo/peran.json belum ada (pohon kerja maupun cabang mvithor/web-demo-v2). Pakai --daftar-peran.');
  const peran = susunPeran(daftar.isi, arg.peran, arg.akunPeran);
  const cerita = await bacaBerkasDemo(AKAR, 'cerita.json', arg.cerita);
  log(`Daftar peran: ${daftar.sumber}`);
  log(`Daftar cerita: ${cerita ? `${cerita.sumber} (${cerita.isi.length})` : 'belum ada'}`);

  const entriPlaywright = path.join(arg.playwright, 'index.mjs');
  if (!existsSync(entriPlaywright)) throw new Error(`Playwright tidak ditemukan di ${arg.playwright}`);
  const { chromium } = await import(pathToFileURL(entriPlaywright).href);

  await fetch(`${API}/api/v1/`, { redirect: 'manual', signal: AbortSignal.timeout(5000) }).catch(() => {
    throw new Error(`Server perekam ${API} belum menyala.`);
  });

  const dirKeluar = path.resolve(arg.keluar || path.join(AKAR, 'src/demo'));
  const berkasLaporan = path.resolve(arg.laporan || path.join(os.tmpdir(), 'rekam-demo-laporan.json'));
  const catatanSemua = [];
  const sudah = new Map();
  let matikanWeb;
  let peramban;
  try {
    matikanWeb = await nyalakanWeb(arg.port);
    // Lapis kedua di bawah penjaga jaringan: peramban tidak bisa menerjemahkan nama host selain localhost.
    peramban = await chromium.launch({ headless: !arg.tampil, args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] });
    for (const entri of peran) {
      log(`\n== ${entri.peran}`);
      const email = cariSurel(akun, entri.akun);
      if (!email) {
        const alasan = entri.akun ? `akun "${entri.akun}" belum ada di berkas akun` : 'akun belum ditentukan di peran.json';
        log(`  DILEWATI: ${alasan}`);
        catatanSemua.push({ peran: entri.peran, status: `dilewati: ${alasan}` });
        continue;
      }
      // Akun dan jalur masuk yang sama (admin PMB = admin sekolah): hasilnya disalin, tidak direkam dua kali.
      const kunci = `${email} ${entri.masuk}`;
      const sama = sudah.get(kunci);
      if (sama) {
        const hasil = { ...sama.hasil, peran: entri.peran };
        await tulisPeran(dirKeluar, hasil, sama.berkas);
        log(`  disalin dari ${sama.hasil.peran} (akun sama)`);
        catatanSemua.push({ peran: entri.peran, status: `disalin dari ${sama.hasil.peran}`, jumlahJawaban: hasil.jawaban.length });
        continue;
      }
      const { catatan, berkas } = await rekamPeran({
        peramban, arg, entri, email, sandi: akun.sandi, cerita: cerita?.isi, dirKeluar, log,
      });
      if (catatan.hasil) sudah.set(kunci, { hasil: catatan.hasil, berkas });
      delete catatan.hasil;
      catatanSemua.push(catatan);
      await mkdir(path.dirname(berkasLaporan), { recursive: true });
      await writeFile(berkasLaporan, sunting(JSON.stringify(catatanSemua, null, 1)));
    }
  } finally {
    await peramban?.close().catch(() => {});
    await matikanWeb?.().catch(() => {});
  }

  await mkdir(path.dirname(berkasLaporan), { recursive: true });
  await writeFile(berkasLaporan, sunting(JSON.stringify(catatanSemua, null, 1)));
  const periksa = await periksaHasil(dirKeluar, { rahasia: [akun.sandi] });
  log('\n== Ringkasan');
  let gagal = false;
  for (const c of catatanSemua) {
    const bermasalah = (c.layar || []).filter((l) => l.masalah || l.terpotong);
    log(`${c.peran}: ${c.status}; ${c.jumlahJawaban ?? 0} jawaban; ${(c.layar || []).length} layar, ${bermasalah.length} bermasalah`);
    if (c.wajibGagal?.length) log(`    rute wajib tanpa jawaban berhasil: ${c.wajibGagal.slice(0, 25).join('; ')}`);
    for (const l of bermasalah.slice(0, 25)) log(`    ${l.jalur}: ${l.masalah || 'terpotong batas waktu'}`);
    const diblokir = Object.keys(c.diblokir || {});
    if (diblokir.length) log(`    non-GET dicegat: ${diblokir.join('; ')}`);
    if (c.galat) gagal = true;
  }
  log(teksLaporanPeriksa(periksa));
  log(`Rincian: ${berkasLaporan}`);
  process.exitCode = periksa.temuan.length || gagal ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  utama().catch((e) => {
    // Sandi tidak pernah ikut pesan: hanya baris pertama, dan isian sandi punya pesannya sendiri.
    console.error(`Perekam berhenti: ${sunting(String(e.message).split('\n')[0])}`);
    process.exitCode = 1;
  });
}
