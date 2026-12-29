// Pengelola masa hidup soket: tersambung HANYA selama ada konsumen aktif.
//
//  - `pakai(pendengar)` memasang pendengar milik satu konsumen dan menyambung soket bila konsumen itu yang pertama.
//  - Pelepas yang dikembalikan melepas pendengar konsumen itu saja; konsumen terakhir yang lepas memutus soket
//    (ditunda satu mikrotugas supaya pasang-lepas-pasang sinkron, mis. React StrictMode, tidak memutus dan menyambung ulang).
//  - `putuskanSemua()` (sesi berakhir): semua pendengar konsumen dilepas dan soket diputus segera; pelepas milik konsumen
//    yang sudah diputus menjadi tanpa efek, jadi tidak mengurangi hitungan konsumen baru.
//  - Soket dibuat dengan `autoConnect: false` dan baru dibuat saat konsumen pertama datang.
//  - `sambungkanLagi()` untuk soket yang TIDAK aktif: socket.io tidak menyambung ulang sendiri sesudah server menolak
//    (`connect_error` dengan `err.data.kode`) atau memutus. Soket dan pendengar yang sama dipakai lagi.
//
// Dipisah dari `socket.js` (yang membaca env dan memuat socket.io-client) supaya perilakunya dapat diuji dengan soket tiruan.

/** Percobaan sambung ulang selama ada konsumen aktif. Setelah dilepas, tidak ada percobaan lagi (soket diputus). */
export const BATAS_SAMBUNG_ULANG = 20;

/** Lama `sambungkanLagi` menunggu hasil sambungan sebelum pemanggil melanjutkan (sambungan tetap berjalan sesudahnya). */
export const BATAS_TUNGGU_SAMBUNG_MS = 5000;

/**
 * Opsi soket dari env Vite. Melempar bila URL atau path belum diatur.
 * @param {() => string|null} ambilToken access token terkini. Dipanggil pada SETIAP sambungan dan hanya dikirim lewat `auth`
 *   (isi paket CONNECT), tidak pernah lewat URL, query, atau header. Backend lama mengabaikannya.
 */
export function opsiSoket(env, ambilToken) {
  const url = env?.VITE_SOCKET_URL;
  const path = env?.VITE_SOCKET_PATH;
  if (!url || !path) throw new Error('Env VITE_SOCKET_URL / VITE_SOCKET_PATH belum diset');
  if (typeof ambilToken !== 'function') throw new TypeError('opsiSoket membutuhkan pengambil token');
  const transports = (env.VITE_SOCKET_TRANSPORTS ?? 'websocket,polling').split(',').map((s) => s.trim());
  const timeout = Number(env.VITE_SOCKET_TIMEOUT ?? 20000);
  return {
    url,
    opsi: {
      path,
      auth: (cb) => cb({ token: ambilToken() }),
      transports,
      withCredentials: true,
      // Tidak tersambung saat modul dimuat: koneksi hanya dimulai `pakai` untuk konsumen aktif.
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: BATAS_SAMBUNG_ULANG,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout,
    },
  };
}

/**
 * @param {() => object} buatSoket pabrik soket (socket.io-client `io(...)` dengan `autoConnect: false`)
 * @param {(soket: object) => void} [saatDibuat] dipanggil sekali saat soket dibuat (mis. pencatat dev)
 */
export function buatPengelolaSoket(buatSoket, saatDibuat) {
  let soket = null;
  let konsumen = 0;
  let masaPakai = 0;
  /** Percobaan `sambungkanLagi` yang masih menunggu hasil: `{ janji, tuntas }`. */
  let penantian = null;
  const terpasang = new Set();

  const ambilSoket = () => {
    if (!soket) {
      soket = buatSoket();
      saatDibuat?.(soket);
    }
    return soket;
  };

  const putuskanBilaKosong = () => {
    if (konsumen !== 0 || !soket) return;
    soket.disconnect();
    penantian?.tuntas();
  };

  return {
    /** @param {Record<string, Function>} pendengar nama peristiwa ke fungsi @returns {() => void} pelepas */
    pakai(pendengar) {
      const s = ambilSoket();
      const daftar = Object.entries(pendengar);
      const catatan = { daftar };
      daftar.forEach(([peristiwa, fn]) => s.on(peristiwa, fn));
      terpasang.add(catatan);
      konsumen += 1;
      const masa = masaPakai;
      if (konsumen === 1) s.connect();
      let lepas = false;
      return () => {
        if (lepas || masa !== masaPakai) return;
        lepas = true;
        daftar.forEach(([peristiwa, fn]) => s.off(peristiwa, fn));
        terpasang.delete(catatan);
        konsumen -= 1;
        if (konsumen === 0) queueMicrotask(putuskanBilaKosong);
      };
    },
    /** Sesi berakhir: lepas semua pendengar konsumen dan putuskan soket sekarang. */
    putuskanSemua() {
      masaPakai += 1;
      terpasang.forEach(({ daftar }) => daftar.forEach(([peristiwa, fn]) => soket?.off(peristiwa, fn)));
      terpasang.clear();
      konsumen = 0;
      soket?.disconnect();
      penantian?.tuntas();
    },
    /**
     * Menyambungkan lagi soket yang tidak aktif. Tanpa konsumen, atau bila soket masih aktif (tersambung atau sedang mencoba),
     * tidak melakukan apa pun. Panggilan berulang selama satu percobaan berbagi janji yang sama.
     * @returns {Promise<void>} selesai saat sambungan berhasil, gagal, dihentikan, atau `batasMs` lewat; tidak pernah ditolak
     */
    sambungkanLagi(batasMs = BATAS_TUNGGU_SAMBUNG_MS) {
      if (penantian) return penantian.janji;
      if (konsumen === 0 || !soket || soket.active) return Promise.resolve();
      const s = soket;
      let selesai;
      const janji = new Promise((r) => { selesai = r; });
      const tuntas = () => {
        clearTimeout(pewaktu);
        s.off('connect', tuntas);
        s.off('connect_error', tuntas);
        penantian = null;
        selesai();
      };
      const pewaktu = setTimeout(tuntas, batasMs);
      penantian = { janji, tuntas };
      s.on('connect', tuntas);
      s.on('connect_error', tuntas);
      s.connect();
      return janji;
    },
    jumlahKonsumen: () => konsumen,
    /** Soket yang sudah dibuat (null sebelum konsumen pertama). */
    soketSekarang: () => soket,
  };
}
