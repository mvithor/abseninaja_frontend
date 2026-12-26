// Penjaga jaringan peramban perekam: HANYA BACA, meneruskan ke server perekam dengan Origin yang diizinkan CORS-nya,
// dan mencatat setiap jawaban. Selain masuk/refresh/keluar, metode non-GET tidak pernah diteruskan.

import { fiturDari } from './format.mjs';

export const ORIGIN_CORS = 'http://localhost:5173';

const JALUR_AUTH = new Set([
  '/api/v1/login',
  '/api/v1/logout',
  '/api/v1/refresh',
  '/api/v1/refresh-token',
  '/api/v1/auth/refresh',
  '/api/v1/mobile/auth/login',
  '/api/v1/mobile/auth/logout',
  '/api/v1/mobile/auth/refresh',
  '/api/v1/presensi-pegawai/logout',
]);

const LOKAL = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Penyaji berkas server perekam (server.sh: --port-penyaji). */
export const PORT_BERKAS = 5136;

/** Jalur yang oleh proxy Vite (`vite.config.js`: awalan `/api`) atau socket.io bisa keluar dari server web perekam. */
const JALUR_PROXY = /^\/(api($|\/|-)|socket\.io)/;

/** `user:sandi@host` tidak pernah dipakai server perekam. */
const tanpaUserinfo = (url) => !url.username && !url.password;

/** Satu-satunya soket yang boleh: milik server Vite perekam sendiri. */
export function bolehSoket(url, portWeb) {
  return url.protocol === 'ws:' && LOKAL.has(url.hostname) && url.port === String(portWeb) && tanpaUserinfo(url)
    && !JALUR_PROXY.test(url.pathname);
}

/** Benar hanya untuk API perekam dan penyaji berkasnya: selain itu tidak boleh dihubungi saat merekam. */
export function alamatPerekam(alamat, portApi = 5135) {
  if (!URL.canParse(alamat)) return false;
  const u = new URL(alamat);
  return u.protocol === 'http:' && tanpaUserinfo(u) && LOKAL.has(u.hostname)
    && [String(portApi), String(PORT_BERKAS)].includes(u.port);
}

/** Galat sambungan ke server (mati atau dinyalakan ulang), bukan jawaban galat dan bukan halaman yang berpindah. */
export const adalahTerputus = (pesan) => /ECONNREFUSED|ECONNRESET|socket hang up|EPIPE/i.test(String(pesan));

/**
 * Nasib satu permintaan:
 * preflight | rekam | auth | blokir | putus (soket) | web (server Vite) | lokal (penyaji berkas) |
 * lanjut (data: dan blob:) | tolak (host luar atau port lain)
 */
export function putuskan(metode, alamat, { portApi, portWeb }) {
  const url = new URL(alamat);
  const m = metode.toUpperCase();
  const baca = m === 'GET' || m === 'HEAD';
  if (url.protocol === 'data:' || url.protocol === 'blob:') return 'lanjut';
  const lokal = url.protocol === 'http:' && tanpaUserinfo(url) && LOKAL.has(url.hostname);
  if (lokal && url.port === String(portWeb)) {
    // Proxy '/api' Vite menuju backend lain: tidak boleh pernah terpakai.
    if (JALUR_PROXY.test(url.pathname)) return 'putus';
    return baca ? 'web' : 'blokir';
  }
  if (url.pathname.startsWith('/socket.io')) return 'putus';
  if (m === 'OPTIONS') return 'preflight';
  if (lokal && url.port === String(portApi)) {
    if (baca) return 'rekam';
    return m === 'POST' || (m === 'DELETE' && url.pathname.endsWith('/logout'))
      ? (JALUR_AUTH.has(url.pathname) ? 'auth' : 'blokir')
      : 'blokir';
  }
  if (!baca) return 'blokir';
  return alamatPerekam(alamat, portApi) ? 'lokal' : 'tolak';
}

const kepalaJawaban = (asli, asalWeb) => {
  const hasil = { ...asli };
  delete hasil['content-encoding'];
  delete hasil['content-length'];
  delete hasil['transfer-encoding'];
  hasil['access-control-allow-origin'] = asalWeb;
  hasil['access-control-allow-credentials'] = 'true';
  hasil['access-control-expose-headers'] = 'Content-Disposition, Content-Type';
  return hasil;
};

/**
 * Memasang penjaga pada satu konteks peramban. `gudang` menampung jawaban. `ambil` hanya diganti uji (tanpa server).
 */
export async function pasangJaringan(context, {
  portApi, portWeb, gudang, log = () => {}, ambil = (route, opsi) => route.fetch(opsi),
}) {
  const asalWeb = `http://localhost:${portWeb}`;
  const keadaan = {
    sibuk: new Set(),
    terakhir: Date.now(),
    diblokir: new Map(),
    tajuk: new Map(),
    jumlahApi: 0,
    terputus: false,
    hostLuar: new Set(),
    login: null,
    loginMobile: null,
    galat: [],
    pingLad: false,
  };

  const tandai = () => { keadaan.terakhir = Date.now(); };
  // Percobaan sambung ulang socket.io (selalu diputus) tidak dihitung sebagai kesibukan.
  context.on('request', (r) => {
    if (r.url().includes('/socket.io')) return;
    keadaan.sibuk.add(r);
    tandai();
  });
  context.on('requestfinished', (r) => { keadaan.sibuk.delete(r); tandai(); });
  context.on('requestfailed', (r) => { keadaan.sibuk.delete(r); tandai(); });

  await context.route('**/*', async (route) => {
    const req = route.request();
    const metode = req.method();
    const alamat = req.url();
    try {
      const nasib = putuskan(metode, alamat, { portApi, portWeb });
      const url = new URL(alamat);
      if (nasib === 'web') return await route.continue();
      if (nasib === 'putus') return await route.abort();
      if (nasib === 'blokir') {
        const kunci = `${metode} ${url.host}${url.pathname}`;
        keadaan.diblokir.set(kunci, (keadaan.diblokir.get(kunci) || 0) + 1);
        return await route.abort();
      }
      if (nasib === 'preflight') {
        return await route.fulfill({
          status: 204,
          headers: {
            'access-control-allow-origin': asalWeb,
            'access-control-allow-credentials': 'true',
            'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
            'access-control-allow-headers': (await req.allHeaders())['access-control-request-headers'] || '*',
          },
        });
      }
      if (nasib === 'tolak') {
        keadaan.hostLuar.add(url.host);
        return await route.abort();
      }
      if (nasib === 'lanjut') return await route.continue();
      const kepala = { ...(await req.allHeaders()), origin: ORIGIN_CORS };
      delete kepala.host;
      delete kepala['content-length'];
      // Penyaji berkas tidak memerlukan token sesi.
      if (nasib === 'lokal') {
        delete kepala.authorization;
        delete kepala.cookie;
      }
      const jawab = await ambil(route, { headers: kepala, maxRedirects: 0 });
      const isi = await jawab.body();
      const tajuk = jawab.headers();
      const status = jawab.status();
      // Pengalihan akan diikuti peramban di luar penjaga ini, jadi tidak diteruskan.
      if (status >= 300 && status < 400 && status !== 304) {
        keadaan.galat.push(`${status} ${url.pathname}: pengalihan tidak diikuti`);
        return await route.abort();
      }
      keadaan.jumlahApi += 1;
      if (nasib === 'auth') {
        if (url.pathname.endsWith('/login')) {
          let badan = null;
          try {
            badan = JSON.parse(isi.toString('utf8'));
          } catch {
            badan = null;
          }
          let email = '';
          try {
            email = JSON.parse(req.postData() || '{}').email || '';
          } catch {
            email = '';
          }
          const catatan = { status, email, badan };
          if (url.pathname === '/api/v1/login') keadaan.login = catatan;
          else keadaan.loginMobile = catatan;
        }
      } else if (nasib === 'rekam' && metode === 'GET') {
        if (url.pathname === '/api/v1/lad/ping' && status === 200) keadaan.pingLad = true;
        gudang.catat({
          url: alamat, status, tipe: tajuk['content-type'] || '', disposisi: tajuk['content-disposition'] || '', isi, fitur: fiturDari(kepala),
        });
        if (status < 300 && kepala.authorization) {
          keadaan.tajuk.set(alamat, Object.fromEntries(Object.entries(kepala).filter(([k]) => k === 'authorization' || k.startsWith('x-'))));
        }
        if (status === 401 || status >= 500) keadaan.galat.push(`${status} ${url.pathname}`);
      } else if (nasib === 'lokal' && metode === 'GET') {
        gudang.catatLuar({ url: alamat, status, tipe: tajuk['content-type'] || '', isi });
      }
      return await route.fulfill({ status, headers: kepalaJawaban(tajuk, asalWeb), body: isi });
    } catch (e) {
      // Server perekam hilang: seluruh rekaman peran ini tidak boleh dipakai.
      if (adalahTerputus(e.message) && new URL(alamat).port === String(portApi)) keadaan.terputus = true;
      // Halaman yang sudah berpindah membatalkan permintaannya sendiri; itu bukan galat rekaman.
      if (!/closed|cancel|already handled/i.test(e.message)) {
        keadaan.galat.push(`${metode} ${new URL(alamat).pathname}: ${e.message.split('\n')[0]}`);
        log(`jaringan: ${metode} ${new URL(alamat).pathname} gagal: ${e.message.split('\n')[0]}`);
      }
      return route.abort().catch(() => {});
    }
  });

  // Soket selain server Vite (socket.io realtime) ditutup: tidak ada yang dikirim ke server.
  await context.routeWebSocket((url) => !bolehSoket(url, portWeb), (ws) => ws.close());

  /** Menunggu sampai tidak ada permintaan berjalan selama `tenang` ms. */
  keadaan.tunggu = async (tenang = 500, batas = 12000) => {
    const mulai = Date.now();
    keadaan.terakhir = Math.max(keadaan.terakhir, mulai - tenang + 250);
    while (Date.now() - mulai < batas) {
      if (keadaan.sibuk.size === 0 && Date.now() - keadaan.terakhir >= tenang) return true;
      await new Promise((r) => { setTimeout(r, 80); });
    }
    keadaan.sibuk.clear();
    return false;
  };

  return keadaan;
}
