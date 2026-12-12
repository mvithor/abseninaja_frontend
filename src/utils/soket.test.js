// Soket WhatsApp (SES-W butir 6): tersambung hanya saat ada konsumen aktif, diputus saat konsumen terakhir lepas dan saat sesi
// berakhir, tanpa sambung ulang sesudahnya. Uji dengan soket tiruan, socket.io-client NYATA (port lokal tertutup, tanpa jaringan
// luar), dan layar WhatsAppList yang dijalankan dengan hook tiruan.
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { afterEach, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { io } from 'socket.io-client';
import { QueryClient } from '@tanstack/react-query';
import { cariSemua, muatModulUji, renderDangkal } from './ujiKomponen.js';
import { BATAS_SAMBUNG_ULANG, buatPengelolaSoket, opsiSoket } from './soketKonsumen.js';
import { daftarkanPemutusSoket, putuskanSoketSesi } from './soketSesi.js';

const mikro = () => new Promise((r) => { queueMicrotask(r); });
const jeda = (ms = 10) => new Promise((r) => { setTimeout(r, ms); });

/** Soket tiruan: mencatat pemasangan pendengar, connect, dan disconnect. */
function soketTiruan() {
  const pendengar = new Map();
  const s = {
    connected: false,
    sambung: 0,
    putus: 0,
    on(peristiwa, fn) { if (!pendengar.has(peristiwa)) pendengar.set(peristiwa, new Set()); pendengar.get(peristiwa).add(fn); return s; },
    off(peristiwa, fn) { pendengar.get(peristiwa)?.delete(fn); return s; },
    connect() { if (!s.connected) { s.connected = true; s.sambung += 1; } return s; },
    disconnect() { s.connected = false; s.putus += 1; return s; },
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

  it('autoConnect false, sambung ulang terbatas, dan opsi env terbaca', () => {
    const { url, opsi } = opsiSoket({ ...env, VITE_SOCKET_TRANSPORTS: 'websocket, polling ', VITE_SOCKET_TIMEOUT: '5000' });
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

  it('env belum diatur: melempar', () => {
    assert.throws(() => opsiSoket({}), /VITE_SOCKET_URL/);
    assert.throws(() => opsiSoket({ VITE_SOCKET_URL: 'x' }), /VITE_SOCKET_PATH/);
  });

  it('socket.js memakai opsiSoket, pengelola, dan pemutus sesi; tanpa sambung otomatis atau sambung ulang tanpa batas', () => {
    const sumber = readFileSync(new URL('./socket.js', import.meta.url), 'utf8');
    assert.match(sumber, /opsiSoket\(import\.meta\.env\)/);
    assert.match(sumber, /buatPengelolaSoket\(/);
    assert.match(sumber, /daftarkanPemutusSoket\(\(\) => pengelola\.putuskanSemua\(\)\)/);
    assert.doesNotMatch(sumber, /reconnectionAttempts: *Infinity/);
    assert.doesNotMatch(sumber, /export default/);
    assert.match(readFileSync(new URL('./soketKonsumen.js', import.meta.url), 'utf8'), /autoConnect: false/);
  });
});

describe('socket.io-client nyata ke port lokal tertutup', () => {
  const soketNyata = () => {
    const { opsi } = opsiSoket({ VITE_SOCKET_URL: 'ws://127.0.0.1:9', VITE_SOCKET_PATH: '/ws', VITE_SOCKET_TRANSPORTS: 'websocket' });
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
        'utils/socket$': `export const pakaiSoket = (p) => { const r = globalThis.__soket; r.dipakai.push(p); return () => { r.dilepas += 1; }; };`,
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

  it('layanan aktif: soket dipakai sekali dengan empat pendengar; dilepas saat halaman dilepas', async () => {
    const { layar } = pasang({ aktif: true, data: [{ sekolah_id: 1, status: 'disconnected' }] });
    await jeda(15);
    assert.equal(globalThis.__soket.dipakai.length, 1);
    assert.deepEqual(Object.keys(globalThis.__soket.dipakai[0]).sort(), ['qr', 'sessionConnected', 'sessionDisconnected', 'sessionError']);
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
