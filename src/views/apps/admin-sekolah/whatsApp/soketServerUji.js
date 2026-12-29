// Server Socket.IO kecil DI MEMORI untuk uji (protokol Engine.IO 4 dan Socket.IO 5, transport websocket), tanpa membuka port.
// Hanya diimpor berkas `*.test.js`, jadi tidak ikut bundel. Klien `socket.io-client` yang diuji NYATA: yang diganti hanya modul
// `ws` di bawahnya, lewat opsi `tiruan` milik `muatModulUji`.

export const TIRUAN_WS = { '^ws$': 'export const WebSocket = function WebSocket(...a) { return globalThis.__serverSoket.terima(...a); };' };

// Pewaktu berjeda sama berjalan sesuai urutan, jadi pesan sampai berurutan seperti pada koneksi sungguhan.
const nanti = (fn) => { setTimeout(fn, 0); };

export function pasangServerSoket() {
  /** Permintaan jabat tangan WebSocket: `[url, protokol, opsi]` persis seperti yang diminta klien. */
  const permintaan = [];
  /** Paket CONNECT Socket.IO beserta isi `auth`. */
  const sambungan = [];
  let klien = [];
  let penolakan = null;
  let ditahan = false;
  let tertahan = [];
  let mati = false;

  const terima = (...argumen) => {
    permintaan.push(argumen);
    let terbuka = true;
    const ws = {
      kirimKeKlien: (data) => nanti(() => { if (terbuka) ws.onmessage?.({ data }); }),
      send(teks) {
        if (!terbuka || !String(teks).startsWith('40')) return;
        sambungan.push({ auth: teks.length > 2 ? JSON.parse(teks.slice(2)) : undefined });
        const jawab = () => ws.kirimKeKlien(penolakan
          ? `44${JSON.stringify({ message: 'ditolak', data: penolakan })}`
          : `40${JSON.stringify({ sid: `s${sambungan.length}` })}`);
        if (ditahan) tertahan.push(jawab);
        else jawab();
      },
      close() {
        if (!terbuka) return;
        terbuka = false;
        klien = klien.filter((k) => k !== ws);
        nanti(() => ws.onclose?.({ code: 1000 }));
      },
    };
    if (mati) {
      nanti(() => ws.onerror?.(new Error('server mati')));
      return ws;
    }
    klien.push(ws);
    nanti(() => { if (terbuka) ws.onopen?.(); });
    ws.kirimKeKlien(`0${JSON.stringify({ sid: 'eio', upgrades: [], pingInterval: 25000, pingTimeout: 20000, maxPayload: 1e6 })}`);
    return ws;
  };
  globalThis.__serverSoket = { terima };

  return {
    permintaan,
    sambungan,
    terbuka: () => klien.length,
    /** `{ kode }` untuk menolak sambungan berikutnya; null untuk menerima. */
    tolakDengan: (data) => { penolakan = data; },
    /** Paket CONNECT diterima tetapi belum dijawab (server masih memeriksa sesi). */
    tahanJawaban: () => { ditahan = true; },
    jawabTertahan: () => { ditahan = false; tertahan.splice(0).forEach((jawab) => jawab()); },
    /** Server tidak terjangkau: jabat tangan WebSocket gagal. */
    matikan: () => { mati = true; },
    kirim: (peristiwa, isi) => klien.forEach((ws) => ws.kirimKeKlien(`42${JSON.stringify([peristiwa, isi])}`)),
    /** Koneksi jatuh seperti gangguan jaringan. */
    jatuhkan: () => klien.forEach((ws) => ws.close()),
    /** `socket.disconnect(true)` di server. */
    putuskan: () => klien.forEach((ws) => { ws.kirimKeKlien('41'); nanti(() => ws.close()); }),
    reset: () => { permintaan.length = 0; sambungan.length = 0; penolakan = null; ditahan = false; tertahan = []; mati = false; },
  };
}
