// Penangkap kode cek VD-W. Kode dari QR ada di fragmen URL (`#kode=...`). Fragmen harus hilang dari URL SEBELUM router
// membaca lokasi: `history.replaceState` tidak memberi tahu BrowserRouter, jadi bila router sempat membaca, `useLocation().hash`
// menyimpan kode di memorinya sampai navigasi berikutnya.
//
// Cakupan KANONIK. React Router mengabaikan kapitalisasi awalan, mendekode segmen, dan menerima garis miring ganda atau penutup
// berulang. Penangkap memakai kanonikalisasi yang sama (`analisisJalur`): pecah jalur menurut `/`, buang segmen kosong, dekode aman
// tiap segmen, awalan harus `verifikasi` tanpa membedakan huruf besar kecil, tepat satu segmen sesudahnya (nomor). Jalur lain
// tidak pernah disentuh.
//
// Titik masuk URL yang dijaga sebelum router membaca lokasi:
// - muat pertama (`pasangPenangkapKode()` dipanggil saat `Router.jsx` dimuat),
// - `popstate` dan `hashchange` (tempel tautan, mundur, maju, entri pulihan): pendengar didaftarkan lebih dulu daripada milik router,
// - `history.pushState` dan `history.replaceState` (navigasi internal PUSH/REPLACE): dibungkus SATU kali (idempoten, dikembalikan
//   saat pelepasan) dan hanya mengubah URL bila jalur kanoniknya /verifikasi/<satu segmen> dan hash memuat `kode=`, atau bila
//   segmen berisi percent-encoding rusak. Selain itu pembungkus meneruskan argumen apa adanya.
//
// Aturan:
// - Hash dengan parameter `kode=` (isi dan panjang apa pun) dikosongkan dari URL dan jalur diganti ke bentuk kanonik. Hash tanpa
//   `kode=` (mis. `#atas`) dibiarkan: jangkar biasa tetap bekerja.
// - Percent-encoding rusak pada jalur verifikasi: jalur diganti ke `/verifikasi/tidak-sah` (penolakan seragam) SEBELUM router
//   mencocokkan, sehingga React Router tidak mencetak nomor mentah ke konsol. State riwayat (idx/key/usr) dipertahankan.
// - Kode dititipkan satu kali, terikat pada ENTRI RIWAYAT yang menangkapnya (kunci `history.state.key`, atau penanda sendiri
//   `vdw` bila tidak ada), dibuang saat entri lain aktif, saat dipakai, atau saat kedaluwarsa (timer aktif 30 detik).
//   Tidak ada redux, penyimpanan peramban, atau atribut DOM.

import { adaParameterKode, bacaKodeDariFragmen } from './aturanVerifikasi.js';

export const UMUR_TITIPAN_MS = 30 * 1000;
export const JALUR_TOLAK = '/verifikasi/tidak-sah';
const POLA_AWALAN = /^verifikasi$/i;

let titipan = null; // { nomor, kode | null, entri, waktu, timer }
let pasangan = null; // { jendela, asli: { pushState, replaceState }, lepas }
const pelanggan = new Set();

const dekode = (segmen) => {
  try {
    return decodeURIComponent(segmen);
  } catch {
    return null;
  }
};

/**
 * Kanonikalisasi jalur seperti React Router: segmen kosong dibuang, segmen didekode, awalan tanpa membedakan huruf besar kecil.
 * Mengembalikan null bila bukan jalur verifikasi dengan tepat satu nomor; `{ rusak: true }` bila ada percent-encoding rusak
 * pada jalur yang berawalan verifikasi; selain itu `{ nomor, jalurKanonik }`.
 */
export function analisisJalur(pathname) {
  if (typeof pathname !== 'string') return null;
  const segmen = pathname.split('/').filter((s) => s !== '');
  if (segmen.length < 2) return null;
  const awalan = dekode(segmen[0]);
  if (awalan === null || !POLA_AWALAN.test(awalan)) return null;
  const terdekode = segmen.slice(1).map(dekode);
  if (terdekode.includes(null)) return { rusak: true };
  if (segmen.length !== 2) return null;
  return { nomor: terdekode[0], jalurKanonik: `/verifikasi/${segmen[1]}` };
}

const kunciEntri = (state) => (state && (state.key ?? state.vdw)) ?? null;
const penanda = () => `vdw-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
/** State yang dipertahankan; hanya bila tidak ada kunci sama sekali ditambahkan penanda entri. */
const denganKunci = (state) => (kunciEntri(state) !== null ? state : { ...(state ?? {}), vdw: penanda() });

const hapusTitipan = () => {
  if (titipan?.timer !== undefined) clearTimeout(titipan.timer);
  titipan = null;
};

const entriSekarang = () => kunciEntri(pasangan?.jendela?.history?.state ?? (typeof window === 'undefined' ? null : window.history?.state));

/** Titipan milik entri lain atau kedaluwarsa dibuang. */
const segar = () => {
  if (!titipan) return null;
  if (Date.now() - titipan.waktu > UMUR_TITIPAN_MS || titipan.entri !== entriSekarang()) hapusTitipan();
  return titipan;
};

function titipkan({ nomor, kode, entri }) {
  hapusTitipan();
  titipan = { nomor, kode, entri, waktu: Date.now() };
  const timer = setTimeout(() => { if (titipan && titipan.timer === timer) hapusTitipan(); }, UMUR_TITIPAN_MS);
  timer.unref?.();
  titipan.timer = timer;
  [...pelanggan].forEach((fn) => fn());
}

/**
 * Menerapkan aturan pada satu URL tujuan. Mengembalikan null bila URL tidak boleh diubah; selain itu
 * `{ url, kode, nomor, rusak }`: URL pengganti (tanpa hash dan query) dan kode yang ditangkap.
 */
function saringBagian(pathname, hash) {
  const analisis = analisisJalur(pathname);
  if (!analisis) return null;
  if (analisis.rusak) return { url: JALUR_TOLAK, rusak: true };
  if (!adaParameterKode(hash)) return null;
  return {
    url: analisis.jalurKanonik, nomor: analisis.nomor, kode: bacaKodeDariFragmen(hash), rusak: false,
  };
}

/** Untuk argumen `pushState`/`replaceState`: URL diuraikan seperti peramban (relatif terhadap dokumen); lintas origin tidak disentuh. */
function saringUrl(url, jendela) {
  let u;
  try {
    u = new URL(String(url), jendela.location.href);
  } catch {
    return null;
  }
  if (u.origin !== jendela.location.origin) return null;
  return saringBagian(u.pathname, u.hash);
}

const asliGanti = (jendela, state, url) => (pasangan?.asli.replaceState ?? jendela.history.replaceState).call(jendela.history, state, '', url);

/** Memeriksa lokasi sekarang (muat pertama, popstate, hashchange, jaring pengaman). */
function periksaLokasi(jendela) {
  segar();
  const { pathname, hash } = jendela.location;
  const hasil = saringBagian(pathname, hash);
  if (!hasil) return;
  const state = hasil.rusak ? jendela.history.state : denganKunci(jendela.history.state);
  asliGanti(jendela, state, hasil.url);
  if (hasil.rusak) { hapusTitipan(); return; }
  titipkan({ nomor: hasil.nomor, kode: hasil.kode, entri: kunciEntri(state) });
}

function bungkus(jendela, nama) {
  const asli = jendela.history[nama];
  jendela.history[nama] = function riwayatDijaga(state, judul, url) {
    const hasil = url == null ? null : saringUrl(url, jendela);
    if (!hasil) {
      const kembali = asli.call(this, state, judul, url);
      segar();
      return kembali;
    }
    const stateBaru = hasil.rusak ? state : denganKunci(state);
    const kembali = asli.call(this, stateBaru, judul, hasil.url);
    if (hasil.rusak) hapusTitipan();
    else titipkan({ nomor: hasil.nomor, kode: hasil.kode, entri: kunciEntri(stateBaru) });
    return kembali;
  };
  return asli;
}

/**
 * Memasang penangkap pada `jendela` dan menangkap fragmen yang sudah ada. Idempoten untuk jendela yang sama.
 * Mengembalikan fungsi pelepas: mencabut pendengar, mengembalikan `pushState`/`replaceState` asli, dan membuang titipan.
 */
export function pasangPenangkapKode(jendela = typeof window === 'undefined' ? undefined : window) {
  if (!jendela?.history || !jendela.location) return () => {};
  if (pasangan?.jendela === jendela) return pasangan.lepas;
  pasangan?.lepas();
  const pendengar = () => periksaLokasi(jendela);
  jendela.addEventListener('popstate', pendengar);
  jendela.addEventListener('hashchange', pendengar);
  const asli = { pushState: bungkus(jendela, 'pushState'), replaceState: bungkus(jendela, 'replaceState') };
  const bungkusan = { pushState: jendela.history.pushState, replaceState: jendela.history.replaceState };
  const lepas = () => {
    jendela.removeEventListener('popstate', pendengar);
    jendela.removeEventListener('hashchange', pendengar);
    // Dikembalikan hanya bila belum ditimpa pihak lain sesudah kita.
    if (jendela.history.pushState === bungkusan.pushState) jendela.history.pushState = asli.pushState;
    if (jendela.history.replaceState === bungkusan.replaceState) jendela.history.replaceState = asli.replaceState;
    hapusTitipan();
    if (pasangan?.lepas === lepas) pasangan = null;
  };
  pasangan = { jendela, asli, lepas };
  periksaLokasi(jendela);
  return lepas;
}

export const penangkapKode = {
  /** Jaring pengaman bila penangkap belum terpasang saat halaman dipasang: memeriksa lokasi sekarang. */
  tangkapSekarang() {
    const jendela = pasangan?.jendela ?? (typeof window === 'undefined' ? undefined : window);
    if (jendela?.history && jendela.location) periksaLokasi(jendela);
  },
  /** Titipan untuk nomor ini milik entri yang aktif? `'sah'` (kode berbentuk sah), `'rusak'`, atau undefined. Tanpa mengambilnya. */
  adaTertunda(nomor) {
    const t = segar();
    if (!t || t.nomor !== nomor) return undefined;
    return t.kode ? 'sah' : 'rusak';
  },
  /** Mengambil titipan untuk nomor ini sekali pakai: `{ kode }` (kode null = parameter rusak) atau undefined. */
  ambil(nomor) {
    const t = segar();
    if (!t || t.nomor !== nomor) return undefined;
    const { kode } = t;
    hapusTitipan();
    return { kode };
  },
  langgan(fn) {
    pelanggan.add(fn);
    return () => { pelanggan.delete(fn); };
  },
};
