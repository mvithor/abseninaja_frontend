// Soket WhatsApp (SES-W butir 6): tersambung hanya saat ada konsumen aktif, diputus saat konsumen terakhir lepas dan saat sesi
// berakhir, tanpa sambung ulang sesudahnya. Uji dengan soket tiruan, socket.io-client NYATA (port lokal tertutup, tanpa jaringan
// luar) dan ke server Socket.IO di memori (`soketServerUji.js`), dan layar WhatsAppList yang dijalankan dengan hook tiruan.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { after, afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { QueryClient } from '@tanstack/react-query';
import { TIRUAN_WS, pasangServerSoket } from '../views/apps/admin-sekolah/whatsApp/soketServerUji.js';
import { cariSemua, muatModulUji, renderDangkal } from './ujiKomponen.js';
import { BATAS_SAMBUNG_ULANG, buatPengelolaSoket, opsiSoket } from './soketKonsumen.js';
import { daftarkanPemutusSoket, putuskanSoketSesi } from './soketSesi.js';

const mikro = () => new Promise((r) => { queueMicrotask(r); });
const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });

const sampai = async (syarat, batasMs = 2000) => {
  const akhir = Date.now() + batasMs;
  while (!syarat()) {
    if (Date.now() > akhir) assert.fail(`syarat tidak terpenuhi dalam ${batasMs} ms: ${syarat}`);
    await jeda(5);
  }
};

/** Soket tiruan: mencatat pemasangan pendengar, connect, dan disconnect. */
function soketTiruan() {
  const pendengar = new Map();
  const s = {
    connected: false,
    active: false,
    sambung: 0,
    putus: 0,
    on(peristiwa, fn) { if (!pendengar.has(peristiwa)) pendengar.set(peristiwa, new Set()); pendengar.get(peristiwa).add(fn); return s; },
    off(peristiwa, fn) { pendengar.get(peristiwa)?.delete(fn); return s; },
    connect() { if (!s.connected) { s.connected = true; s.active = true; s.sambung += 1; } return s; },
    disconnect() { s.connected = false; s.active = false; s.putus += 1; return s; },
    /** Server menolak jabat tangan: soket tidak aktif lagi dan socket.io tidak menyambung ulang. */
    tolak(kode) { s.connected = false; s.active = false; s.pancarkan('connect_error', Object.assign(new Error('ditolak'), { data: { kode } })); },
    pancarkan(peristiwa, ...a) { [...(pendengar.get(peristiwa) ?? [])].forEach((fn) => fn(...a)); },
    jumlahPendengar: () => [...pendengar.values()].reduce((n, set) => n + set.size, 0),
  };
  return s;
}
const konsumen = (log, nama) => ({ qr: (d) => log.push([nama, 'qr', d]), sessionConnected: (d) => log.push([nama, 'tersambung', d]) });

describe('pengelola soket (soket tiruan)', () => {
  let s;
  let dibuat;
  let p;
  beforeEach(() => { s = soketTiruan(); dibuat = 0; p = buatPengelolaSoket(() => { dibuat += 1; return s; }); });

  it('tanpa konsumen: soket belum dibuat dan tidak tersambung', () => {
    assert.equal(dibuat, 0);
    assert.equal(p.soketSekarang(), null);
    assert.equal(p.jumlahKonsumen(), 0);
  });

  it('konsumen pertama menyambung sekali; konsumen kedua tidak menyambung lagi', () => {
    const lepas1 = p.pakai(konsumen([], 'a'));
    assert.equal(s.sambung, 1);
    const lepas2 = p.pakai(konsumen([], 'b'));
    assert.equal(s.sambung, 1);
    assert.equal(dibuat, 1, 'satu soket bersama');
    assert.equal(p.jumlahKonsumen(), 2);
    lepas1();
    lepas2();
  });

  it('melepas konsumen bukan yang terakhir hanya melepas pendengarnya; soket tetap tersambung', async () => {
    const log = [];
    const lepas1 = p.pakai(konsumen(log, 'a'));
    const lepas2 = p.pakai(konsumen(log, 'b'));
    lepas1();
    await mikro();
    assert.equal(s.putus, 0);
    assert.equal(s.connected, true);
    s.pancarkan('qr', 1);
    assert.deepEqual(log, [['b', 'qr', 1]], 'pendengar konsumen a sudah dilepas');
    lepas2();
  });

  it('konsumen terakhir lepas: semua pendengar dilepas dan soket diputus', async () => {
    const lepas1 = p.pakai(konsumen([], 'a'));
    const lepas2 = p.pakai(konsumen([], 'b'));
    lepas1();
    lepas2();
    assert.equal(s.jumlahPendengar(), 0, 'pendengar langsung dilepas');
    await mikro();
    assert.equal(s.putus, 1);
    assert.equal(s.connected, false);
    assert.equal(p.jumlahKonsumen(), 0);
  });

  it('pelepas dua kali tidak mengurangi hitungan dua kali', async () => {
    const lepas1 = p.pakai(konsumen([], 'a'));
    const lepas2 = p.pakai(konsumen([], 'b'));
    lepas1();
    lepas1();
    await mikro();
    assert.equal(p.jumlahKonsumen(), 1);
    assert.equal(s.putus, 0);
    lepas2();
  });

  it('pasang, lepas, pasang sinkron (StrictMode): tidak diputus dan tidak disambung ulang', async () => {
    const lepas1 = p.pakai(konsumen([], 'a'));
    lepas1();
    const lepas2 = p.pakai(konsumen([], 'a'));
    await mikro();
    assert.equal(s.putus, 0);
    assert.equal(s.sambung, 1);
    assert.equal(s.connected, true);
    lepas2();
  });

  it('konsumen baru sesudah semua lepas menyambung lagi', async () => {
    p.pakai(konsumen([], 'a'))();
    await mikro();
    assert.equal(s.connected, false);
    p.pakai(konsumen([], 'b'));
    assert.equal(s.sambung, 2);
  });

  it('sesi berakhir: semua pendengar dilepas dan soket diputus segera; pelepas lama tanpa efek', async () => {
    const log = [];
    const lepas1 = p.pakai(konsumen(log, 'a'));
    p.pakai(konsumen(log, 'b'));
    p.putuskanSemua();
    assert.equal(s.connected, false);
    assert.equal(s.putus, 1);
    assert.equal(s.jumlahPendengar(), 0);
    assert.equal(p.jumlahKonsumen(), 0);
    s.pancarkan('qr', 9);
    assert.deepEqual(log, []);
    // Konsumen baru (sesi baru) tersambung; pelepas milik sesi lama tidak mengurangi hitungannya.
    const lepasBaru = p.pakai(konsumen(log, 'c'));
    assert.equal(s.sambung, 2);
    lepas1();
    await mikro();
    assert.equal(p.jumlahKonsumen(), 1);
    assert.equal(s.connected, true);
    lepasBaru();
  });

  it('putuskanSemua tanpa soket tidak melempar', () => {
    assert.doesNotThrow(() => p.putuskanSemua());
  });

  it('sambungkanLagi: soket ditolak disambungkan lagi dengan soket yang sama, tanpa pendengar ganda', async () => {
    const log = [];
    p.pakai(konsumen(log, 'a'));
    s.tolak('SESI_TIDAK_SAH');
    const pendengar = s.jumlahPendengar();
    const janji = p.sambungkanLagi();
    assert.equal(p.sambungkanLagi(), janji, 'panggilan kedua berbagi percobaan yang sama');
    assert.equal(s.sambung, 2);
    assert.equal(dibuat, 1, 'tidak ada soket kedua');
    s.pancarkan('connect');
    assert.equal(await janji, null);
    assert.equal(s.jumlahPendengar(), pendengar, 'pendengar penunggu dilepas');
    s.pancarkan('qr', 1);
    assert.deepEqual(log, [['a', 'qr', 1]], 'satu peristiwa, satu panggilan');
  });

  it('sambungkanLagi selesai saat ditolak lagi, lalu dapat dicoba lagi', async () => {
    p.pakai({});
    s.tolak('LAYANAN_SEMENTARA');
    const janji = p.sambungkanLagi();
    s.tolak('LAYANAN_SEMENTARA');
    assert.equal((await janji).data.kode, 'LAYANAN_SEMENTARA', 'galat penolakan diteruskan ke pemanggil');
    p.sambungkanLagi();
    assert.equal(s.sambung, 3);
    p.putuskanSemua();
  });

  it('sambungkanLagi tanpa konsumen atau pada soket yang masih aktif: tidak menyambung', async () => {
    await p.sambungkanLagi();
    assert.equal(dibuat, 0);
    const lepas = p.pakai({});
    await p.sambungkanLagi();
    assert.equal(s.sambung, 1, 'soket aktif dibiarkan');
    lepas();
    await mikro();
    await p.sambungkanLagi();
    assert.equal(s.sambung, 1, 'tanpa konsumen');
  });

  it('sambungkanLagi tidak menahan pemanggil: batas waktu, sesi berakhir, dan konsumen terakhir lepas', async () => {
    p.pakai({});
    s.tolak('LAYANAN_SEMENTARA');
    const pendengar = s.jumlahPendengar();
    assert.equal(await p.sambungkanLagi(5), null);
    assert.equal(s.jumlahPendengar(), pendengar, 'pendengar penunggu dilepas');

    s.tolak('LAYANAN_SEMENTARA');
    const saatSesiBerakhir = p.sambungkanLagi(60_000);
    p.putuskanSemua();
    await saatSesiBerakhir;
    assert.equal(s.active, false);
    await p.sambungkanLagi();
    assert.equal(s.active, false, 'sesi berakhir: tidak menyambung lagi');

    const lepas = p.pakai({});
    s.tolak('LAYANAN_SEMENTARA');
    const saatLepas = p.sambungkanLagi(60_000);
    lepas();
    await saatLepas;
    assert.equal(s.active, false);
    assert.equal(s.jumlahPendengar(), 0);
  });

  it('saatDibuat dipanggil sekali saat soket dibuat', () => {
    const dicatat = [];
    const q = buatPengelolaSoket(() => s, (soket) => dicatat.push(soket));
    q.pakai({})();
    q.pakai({})();
    assert.deepEqual(dicatat, [s]);
  });
});

describe('opsiSoket', () => {
  const env = { VITE_SOCKET_URL: 'https://soket.tiruan.test', VITE_SOCKET_PATH: '/ws' };
  const tanpaToken = () => null;

  it('autoConnect false, sambung ulang terbatas, dan opsi env terbaca', () => {
    const { url, opsi } = opsiSoket({ ...env, VITE_SOCKET_TRANSPORTS: 'websocket, polling ', VITE_SOCKET_TIMEOUT: '5000' }, tanpaToken);
    assert.equal(url, 'https://soket.tiruan.test');
    assert.equal(opsi.autoConnect, false);
    assert.equal(opsi.reconnection, true);
    assert.equal(opsi.reconnectionAttempts, BATAS_SAMBUNG_ULANG);
    assert.ok(Number.isFinite(opsi.reconnectionAttempts), 'tidak tanpa batas');
    assert.deepEqual(opsi.transports, ['websocket', 'polling']);
    assert.equal(opsi.timeout, 5000);
    assert.equal(opsi.path, '/ws');
    assert.equal(opsi.withCredentials, true);
  });

  it('auth berupa fungsi yang membaca token setiap kali dipanggil; token tidak ada di URL atau opsi lain', () => {
    let token = 'token-1';
    const { url, opsi } = opsiSoket(env, () => token);
    const kirim = () => { let isi; opsi.auth((d) => { isi = d; }); return isi; };
    assert.deepEqual(kirim(), { token: 'token-1' });
    token = 'token-2';
    assert.deepEqual(kirim(), { token: 'token-2' });
    assert.equal(url, env.VITE_SOCKET_URL);
    assert.equal(opsi.query, undefined);
    assert.equal(opsi.extraHeaders, undefined);
    assert.doesNotMatch(JSON.stringify({ url, opsi }), /token/);
  });

  it('pengambil token wajib: lupa menyambungkannya langsung melempar', () => {
    assert.throws(() => opsiSoket(env), /pengambil token/);
  });

  it('env belum diatur: melempar', () => {
    assert.throws(() => opsiSoket({}), /VITE_SOCKET_URL/);
    assert.throws(() => opsiSoket({ VITE_SOCKET_URL: 'x' }), /VITE_SOCKET_PATH/);
  });

  it('socket.js memakai opsiSoket, pengelola, dan pemutus sesi; tanpa sambung otomatis atau sambung ulang tanpa batas', () => {
    const sumber = readFileSync(new URL('./socket.js', import.meta.url), 'utf8');
    assert.match(sumber, /ambilToken = \(\) => store\.getState\(\)\.user\.accessToken/);
    assert.match(sumber, /opsiSoket\(import\.meta\.env, ambilToken\)/);
    assert.match(sumber, /buatPengelolaSoket\(/);
    assert.match(sumber, /daftarkanPemutusSoket\(\(\) => pengelola\.putuskanSemua\(\)\)/);
    assert.doesNotMatch(sumber, /reconnectionAttempts: *Infinity/);
    assert.doesNotMatch(sumber, /export default/);
    assert.match(readFileSync(new URL('./soketKonsumen.js', import.meta.url), 'utf8'), /autoConnect: false/);
  });
});

describe('socket.io-client nyata ke port lokal tertutup', () => {
  const soketNyata = () => {
    const { opsi } = opsiSoket({ VITE_SOCKET_URL: 'ws://127.0.0.1:9', VITE_SOCKET_PATH: '/ws', VITE_SOCKET_TRANSPORTS: 'websocket' }, () => null);
    return io('ws://127.0.0.1:9', { ...opsi, reconnectionDelay: 10, reconnectionDelayMax: 20, randomizationFactor: 0, timeout: 200 });
  };
  let soket;
  afterEach(() => { soket?.disconnect(); soket?.io?.engine?.close?.(); });

  it('dibuat dengan autoConnect false: tidak ada percobaan sambung sampai pakai', async () => {
    soket = soketNyata();
    let percobaan = 0;
    soket.io.on('reconnect_attempt', () => { percobaan += 1; });
    soket.on('connect_error', () => { percobaan += 1; });
    await jeda(150);
    assert.equal(percobaan, 0);
    assert.equal(soket.connected, false);
    assert.equal(soket.active, false);
  });

  it('sesudah konsumen terakhir lepas: tidak ada percobaan sambung ulang', async () => {
    soket = soketNyata();
    const p = buatPengelolaSoket(() => soket);
    let percobaan = 0;
    soket.io.on('reconnect_attempt', () => { percobaan += 1; });
    const lepas = p.pakai({});
    // Percobaan sambung ulang berjalan selama konsumen aktif.
    for (let i = 0; i < 60 && percobaan < 2; i += 1) await jeda(10);
    assert.ok(percobaan >= 1, 'sambung ulang berjalan selama ada konsumen');
    lepas();
    await mikro();
    await jeda(20);
    const sesudahLepas = percobaan;
    await jeda(250);
    assert.equal(percobaan, sesudahLepas, 'tidak ada percobaan sesudah dilepas');
    assert.equal(soket.active, false);
  });

  it('sesi berakhir saat konsumen aktif: percobaan sambung ulang berhenti', async () => {
    soket = soketNyata();
    const p = buatPengelolaSoket(() => soket);
    let percobaan = 0;
    soket.io.on('reconnect_attempt', () => { percobaan += 1; });
    p.pakai({});
    for (let i = 0; i < 60 && percobaan < 1; i += 1) await jeda(10);
    p.putuskanSemua();
    await jeda(20);
    const sesudah = percobaan;
    await jeda(250);
    assert.equal(percobaan, sesudah);
  });
});

describe('socket.js nyata ke server di memori', () => {
  const PENOLAKAN = { kode: 'SESI_TIDAK_SAH' };
  let server;
  let m;
  before(async () => {
    server = pasangServerSoket();
    m = await muatModulUji({
      soket: 'src/utils/socket.js', toko: 'src/store/Store.js', user: 'src/store/apps/user/userSlice.js', pemutus: 'src/utils/soketSesi.js',
      cache: 'src/utils/cacheSesi.js',
    }, { tiruan: TIRUAN_WS, env: { VITE_SOCKET_URL: 'ws://soket.tiruan.test', VITE_SOCKET_PATH: '/ws', VITE_SOCKET_TRANSPORTS: 'websocket' } });
  });
  after(() => { delete globalThis.__serverSoket; });
  beforeEach(() => { server.reset(); });
  afterEach(async () => { m.soket.putuskanSoket(); await sampai(() => server.terbuka() === 0); });

  const token = (nama) => `rahasia-${nama}.${Buffer.from(JSON.stringify({ userId: 1, exp: 4102444800 })).toString('base64url')}.y`;
  const masuk = (accessToken) => m.toko.store.dispatch(m.user.setUser({ name: 'A', role: 'admin sekolah', userId: 1, accessToken }));
  const tokenDiterima = () => server.sambungan.map((c) => c.auth?.token);

  it('tiap sambungan, termasuk sambung ulang otomatis, membawa token terbaru; URL dan header tidak memuatnya', async () => {
    masuk(token(1));
    m.soket.pakaiSoket({});
    await sampai(() => server.sambungan.length === 1);
    masuk(token(2));
    server.jatuhkan();
    await sampai(() => server.sambungan.length === 2, 4000);
    assert.deepEqual(tokenDiterima(), [token(1), token(2)]);
    assert.equal(server.permintaan.length, 2);
    server.permintaan.forEach(([url, ...sisa]) => {
      assert.match(url, /^ws:\/\/soket\.tiruan\.test\/ws\/\?/);
      assert.doesNotMatch(url, /rahasia|token/);
      assert.doesNotMatch(JSON.stringify(sisa), /rahasia/, 'opsi jabat tangan, termasuk header');
    });
  });

  it('ditolak: tidak menyambung ulang sendiri; sambungkanLagi memakai token terbaru, satu koneksi, dan satu panggilan per peristiwa', async () => {
    const log = [];
    masuk(token('lama'));
    server.tolakDengan(PENOLAKAN);
    m.soket.pakaiSoket({ connect_error: (e) => log.push(e.data?.kode), connect: () => log.push('tersambung'), qr: (d) => log.push(d.qr) });
    await sampai(() => log.length === 1);
    assert.deepEqual(log, ['SESI_TIDAK_SAH']);
    // Jeda sambung ulang pertama paling lama 1500 ms (1000 ms, acak 50 persen).
    await jeda(1700);
    assert.equal(server.sambungan.length, 1, 'tidak ada sambung ulang otomatis sesudah penolakan');

    masuk(token('baru'));
    server.tolakDengan(null);
    await Promise.all([m.soket.sambungkanLagi(), m.soket.sambungkanLagi()]);
    assert.deepEqual(tokenDiterima(), [token('lama'), token('baru')]);
    assert.equal(server.terbuka(), 1);
    server.kirim('qr', { sekolah_id: 1, qr: 'QR' });
    await sampai(() => log.length === 3);
    await jeda(30);
    assert.deepEqual(log, ['SESI_TIDAK_SAH', 'tersambung', 'QR']);
  });

  it('jabat tangan masih diperiksa server: sambungkanLagi menunggu jawabannya tanpa CONNECT kedua (soket ganda di server)', async () => {
    masuk(token('t'));
    server.tolakDengan(PENOLAKAN);
    server.tahanJawaban();
    m.soket.pakaiSoket({});
    await sampai(() => server.sambungan.length === 1);
    const janji = m.soket.sambungkanLagi();
    server.jawabTertahan();
    assert.equal((await janji).data.kode, 'SESI_TIDAK_SAH');
    assert.equal(server.sambungan.length, 1);
    assert.equal(server.permintaan.length, 1);
  });

  it('galat jaringan: selama socket.io mengulang sendiri, sambungkanLagi tidak menahan pemanggil', async () => {
    masuk(token('t'));
    let galat = 0;
    server.matikan();
    m.soket.pakaiSoket({ connect_error: () => { galat += 1; } });
    await sampai(() => galat === 1);
    const mulai = Date.now();
    assert.equal(await m.soket.sambungkanLagi(), null);
    assert.ok(Date.now() - mulai < 1000);
  });

  it('generasi sesi naik (sekolah atau persona berganti): soket lama diputus segera, konsumen baru tersambung dengan token baru', async () => {
    const log = [];
    masuk(token('sekolah-lama'));
    m.soket.pakaiSoket({ connect: () => log.push('lama'), qr: () => log.push('qr lama') });
    await sampai(() => log.length === 1);
    masuk(token('sekolah-baru'));
    m.cache.naikkanGenerasiSesi();
    m.soket.pakaiSoket({ connect: () => log.push('baru'), qr: () => log.push('qr baru') });
    await sampai(() => log.length === 2);
    server.kirim('qr', {});
    await sampai(() => log.length === 3);
    assert.deepEqual(log, ['lama', 'baru', 'qr baru']);
    await sampai(() => server.terbuka() === 1);
    assert.deepEqual(tokenDiterima(), [token('sekolah-lama'), token('sekolah-baru')]);
  });

  it('tanpa sesi masuk: tidak ada yang disambungkan', async () => {
    m.toko.store.dispatch(m.user.clearUser());
    m.soket.pakaiSoket({})();
    await jeda(30);
    assert.equal(server.permintaan.length, 0);
  });

  it('diputus server (sesi dicabut): sambungkanLagi menyambung lagi', async () => {
    masuk(token('t'));
    let putus = 0;
    let tersambung = 0;
    m.soket.pakaiSoket({ connect: () => { tersambung += 1; }, disconnect: () => { putus += 1; } });
    await sampai(() => tersambung === 1);
    server.putuskan();
    await sampai(() => putus === 1);
    await m.soket.sambungkanLagi();
    assert.equal(server.sambungan.length, 2);
  });

  it('sesi berakhir: soket diputus dan sambungkanLagi tidak menyambung tanpa konsumen baru', async () => {
    const log = [];
    masuk(token('t'));
    server.tolakDengan(PENOLAKAN);
    m.soket.pakaiSoket({ connect_error: () => log.push('ditolak') });
    await sampai(() => log.length === 1);
    m.pemutus.putuskanSoketSesi();
    await m.soket.sambungkanLagi();
    await jeda(50);
    assert.equal(server.sambungan.length, 1);
    assert.deepEqual(log, ['ditolak']);
  });
});

describe('pemutus sesi', () => {
  it('putuskanSoketSesi memanggil semua pemutus terdaftar dan tahan terhadap pemutus yang melempar', () => {
    const panggilan = [];
    const lepas1 = daftarkanPemutusSoket(() => { throw new Error('gagal'); });
    const lepas2 = daftarkanPemutusSoket(() => panggilan.push('b'));
    putuskanSoketSesi();
    assert.deepEqual(panggilan, ['b']);
    lepas1();
    lepas2();
    putuskanSoketSesi();
    assert.deepEqual(panggilan, ['b'], 'pemutus yang dicabut tidak dipanggil lagi');
  });

  it('sesi berakhir lewat pembersih cache sesi memutus soket dan melepas pendengar konsumen', async () => {
    const mod = await muatModulUji({
      cache: 'src/utils/cacheSesi.js', pemutus: 'src/utils/soketSesi.js', kons: 'src/utils/soketKonsumen.js',
      user: 'src/store/apps/user/userSlice.js', rtk: '@reduxjs/toolkit',
    });
    const s = soketTiruan();
    const p = mod.kons.buatPengelolaSoket(() => s);
    mod.pemutus.daftarkanPemutusSoket(() => p.putuskanSemua());
    const store = mod.rtk.configureStore({ reducer: { user: mod.user.default } });
    store.dispatch(mod.user.setUser({
      name: 'A', role: 'admin sekolah', userId: 1, accessToken: `x.${Buffer.from(JSON.stringify({ userId: 1, exp: 4102444800 })).toString('base64url')}.y`,
    }));
    const lepas = mod.cache.pasangPembersihCacheSesi({ store, queryClient: new QueryClient() });
    const log = [];
    p.pakai(konsumen(log, 'a'));
    assert.equal(s.connected, true);
    store.dispatch(mod.user.clearUser());
    assert.equal(s.connected, false, 'soket diputus saat sesi berakhir');
    assert.equal(s.jumlahPendengar(), 0);
    lepas();
  });
});

describe('WhatsAppList', () => {
  let m;
  before(async () => {
    m = await muatModulUji({
      halaman: 'src/views/apps/admin-sekolah/whatsApp/WhatsAppList.jsx',
      status: 'src/apps/admin-sekolah/whatsApp/statusWhatsapp.js',
    }, {
      tiruan: {
        '(^|/)axiosInstance$': 'export default { get: async () => ({ data: {} }), delete: async () => ({ data: {} }) };',
        'utils/socket$': `export const pakaiSoket = (p) => { const r = globalThis.__soket; r.dipakai.push(p); return () => { r.dilepas += 1; }; };
          export const sambungkanLagi = async () => {};`,
      },
    });
  });

  const pasang = (data) => {
    globalThis.__soket = { dipakai: [], dilepas: 0 };
    const qc = new QueryClient();
    globalThis.__uji = {
      queryClient: qc,
      useQuery: () => ({ data, isPending: false, fetchStatus: 'idle', isError: false }),
    };
    const layar = renderDangkal(m.halaman.default, {});
    return { layar, qc };
  };

  it('layanan aktif: soket dipakai sekali dengan pendengar WhatsApp dan sambungan; dilepas saat halaman dilepas', async () => {
    const { layar } = pasang({ aktif: true, data: [{ sekolah_id: 1, status: 'disconnected' }] });
    await jeda(15);
    assert.equal(globalThis.__soket.dipakai.length, 1);
    assert.deepEqual(Object.keys(globalThis.__soket.dipakai[0]).sort(), ['connect', 'connect_error', 'qr', 'sessionConnected', 'sessionDisconnected', 'sessionError']);
    assert.equal(globalThis.__soket.dilepas, 0);
    layar.bongkar();
    assert.equal(globalThis.__soket.dilepas, 1, 'pendengar dilepas dan konsumen dilepas dari pengelola');
  });

  it('layanan tidak aktif atau belum diketahui: soket tidak dimuat dan tidak dipakai', async () => {
    const { layar } = pasang({ aktif: false, data: [] });
    await jeda(15);
    assert.equal(globalThis.__soket.dipakai.length, 0);
    layar.bongkar();
  });

  it('berpindah sesi (klik Hubungkan) tidak melepas dan memasang ulang pendengar soket', async () => {
    const { layar } = pasang({ aktif: true, data: [{ sekolah_id: 1, status: 'disconnected' }] });
    await jeda(15);
    const sesi = cariSemua(layar.render(), (_el, n) => n === 'WhatsAppSession')[0];
    await sesi.props.handleConnect(1);
    layar.render();
    await jeda(15);
    assert.equal(globalThis.__soket.dipakai.length, 1, 'tetap satu pemasangan');
    assert.equal(globalThis.__soket.dilepas, 0);
    // Pendengar tetap melihat sesi yang baru dipilih lewat ref.
    globalThis.__soket.dipakai[0].qr({ sekolah_id: 1, qr: 'data:image/png;base64,AAA' });
    const dialog = cariSemua(layar.render(), (_el, n) => n === 'Dialog')[0];
    assert.equal(dialog.props.open, true);
    layar.bongkar();
    assert.equal(globalThis.__soket.dilepas, 1);
  });

  it('fitur berganti dari aktif ke mati: pendengar dilepas; kembali aktif memasang lagi', async () => {
    const { layar } = pasang({ aktif: true, data: [] });
    await jeda(15);
    assert.equal(globalThis.__soket.dipakai.length, 1);
    globalThis.__uji.useQuery = () => ({ data: { aktif: false, data: [] }, isPending: false, fetchStatus: 'idle', isError: false });
    layar.render();
    assert.equal(globalThis.__soket.dilepas, 1);
    globalThis.__uji.useQuery = () => ({ data: { aktif: true, data: [] }, isPending: false, fetchStatus: 'idle', isError: false });
    layar.render();
    await jeda(15);
    assert.equal(globalThis.__soket.dipakai.length, 2);
    layar.bongkar();
  });
});
