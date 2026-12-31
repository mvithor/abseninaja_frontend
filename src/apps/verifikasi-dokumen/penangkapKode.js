// Penangkap kode cek VD-W. Kode dari QR ada di fragmen URL (`#kode=...`). Fragmen harus hilang dari URL SEBELUM router
// membaca lokasi: `history.replaceState` tidak memberi tahu BrowserRouter, jadi bila router sempat membaca, `useLocation().hash`
// menyimpan kode di memorinya sampai navigasi berikutnya.
//
// Cakupan KANONIK dan SEMPIT. React Router mengabaikan kapitalisasi awalan, mendekode segmen, dan menerima garis miring ganda atau
// penutup berulang. Penangkap memakai kanonikalisasi yang sama (`analisisJalur`) tetapi HANYA untuk rute VD-W yang sebenarnya:
// tepat dua segmen tidak kosong, awalan `verifikasi` (tanpa membedakan huruf besar kecil) lalu nomor. Jalur lain (termasuk
// `/verifikasi/x/extra`, yang jatuh ke wildcard) tidak pernah disentuh.
//
// Titik masuk URL yang dijaga sebelum router membaca lokasi:
// - muat pertama (`pasangPenangkapKode()` dipanggil saat `Router.jsx` dimuat),
// - `popstate` dan `hashchange` (tempel tautan, mundur, maju, entri pulihan): pendengar didaftarkan lebih dulu daripada milik router,
// - `history.pushState` dan `history.replaceState` (navigasi internal PUSH/REPLACE): dibungkus SATU kali (idempoten, dikembalikan
//   saat pelepasan). Pembungkus meneruskan `this`, argumen (tanpa mengubah state sedikit pun, tanpa menyisipkan penanda), dan nilai
//   balik apa adanya; yang berubah hanya URL (satu konversi string) pada jalur verifikasi yang membawa kode.
//
// Aturan:
// - Hash yang memuat `kode=` DI POSISI MANA PUN (`#kode=..`, `#a&kode=..`, `#a#kode=..`) dibersihkan seluruhnya, jalur dikanonikkan,
//   dan kodenya dititipkan (null bila bentuknya tidak sah, yang membatalkan pemeriksaan lama dan menampilkan penolakan seragam).
//   Parameter `kode` pada QUERY dihapus dari URL (parameter lain dan jangkar biasa dipertahankan) dan tidak dipakai.
//   Hash tanpa `kode=` (mis. `#atas`) dibiarkan.
// - Percent-encoding rusak pada nomor di rute VD-W: jalur diganti ke `/verifikasi/tidak-sah` SEBELUM router mencocokkan, sehingga
//   React Router tidak mencetak nomor mentah ke konsol.
// - Kode dititipkan satu kali. Identitas entri TIDAK diambil dari `history.state` (milik pemanggil) melainkan dari urutan operasi:
//   titipan gugur pada `popstate`, pada setiap PUSH yang sukses tanpa kode, pada REPLACE yang mengubah tujuan, saat dipakai, dan
//   lewat timer aktif 30 detik. REPLACE tanpa URL atau tanpa perubahan lokasi (inisialisasi React Router) tidak menggugurkan.
//   Tidak ada redux, penyimpanan peramban, atau atribut DOM.

import { adaParameterKode, bacaKodeDariFragmen } from './aturanVerifikasi.js';

export const UMUR_TITIPAN_MS = 30 * 1000;
export const JALUR_TOLAK = '/verifikasi/tidak-sah';
const POLA_AWALAN = /^verifikasi$/i;

let titipan = null; // { nomor, kode | null, waktu, timer }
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
 * Hanya rute VD-W yang sebenarnya (tepat dua segmen): `null` untuk jalur lain; `{ rusak: true }` bila nomor berisi
 * percent-encoding rusak; selain itu `{ nomor, jalurKanonik }`.
 */
export function analisisJalur(pathname) {
  if (typeof pathname !== 'string') return null;
  const segmen = pathname.split('/').filter((s) => s !== '');
  if (segmen.length !== 2) return null;
  const awalan = dekode(segmen[0]);
  if (awalan === null || !POLA_AWALAN.test(awalan)) return null;
  const nomor = dekode(segmen[1]);
  if (nomor === null) return { rusak: true };
  return { nomor, jalurKanonik: `/verifikasi/${segmen[1]}` };
}

const hapusTitipan = () => {
  if (titipan?.timer !== undefined) clearTimeout(titipan.timer);
  titipan = null;
};

/** Titipan kedaluwarsa dibuang (timer aktif sudah melakukannya; ini jaring pengaman bila timer tertunda). */
const segar = () => {
  if (titipan && Date.now() - titipan.waktu > UMUR_TITIPAN_MS) hapusTitipan();
  return titipan;
};

function titipkan({ nomor, kode }) {
  hapusTitipan();
  titipan = { nomor, kode, waktu: Date.now() };
  const timer = setTimeout(() => { if (titipan && titipan.timer === timer) hapusTitipan(); }, UMUR_TITIPAN_MS);
  timer.unref?.();
  titipan.timer = timer;
  [...pelanggan].forEach((fn) => fn());
}

/** Query tanpa parameter `kode` (kunci didekode); parameter lain dipertahankan persis seperti aslinya. */
function tanpaKodeQuery(search) {
  const potongan = search.replace(/^\?/, '').split('&').filter((p) => p !== '');
  const sisa = potongan.filter((p) => {
    const kunci = dekode(p.split('=')[0].replace(/\+/g, ' '));
    return kunci !== 'kode';
  });
  return { ada: sisa.length !== potongan.length, query: sisa.length ? `?${sisa.join('&')}` : '' };
}

/**
 * Menerapkan aturan pada satu lokasi. Mengembalikan null bila tidak boleh diubah; selain itu `{ url, nomor, kode, ada, rusak }`:
 * URL pengganti dan, bila hash berparameter kode, kode yang ditangkap (`ada`).
 */
function saringBagian(pathname, search, hash) {
  const analisis = analisisJalur(pathname);
  if (!analisis) return null;
  if (analisis.rusak) return { url: JALUR_TOLAK, rusak: true, ada: false };
  const adaHash = adaParameterKode(hash);
  const kueri = tanpaKodeQuery(search);
  if (!adaHash && !kueri.ada) return null;
  return {
    url: `${analisis.jalurKanonik}${kueri.query}${adaHash ? '' : hash}`,
    nomor: analisis.nomor,
    kode: adaHash ? bacaKodeDariFragmen(hash) : null,
    ada: adaHash,
    rusak: false,
  };
}

/** Untuk argumen `pushState`/`replaceState` (sudah berupa string): diuraikan seperti peramban; lintas origin tidak disentuh. */
function saringUrl(alamat, jendela) {
  let u;
  try {
    u = new URL(alamat, jendela.location.href);
  } catch {
    return null;
  }
  if (u.origin !== jendela.location.origin) return null;
  return saringBagian(u.pathname, u.search, u.hash);
}

const asliGanti = (jendela, state, url) => (pasangan?.asli.replaceState ?? jendela.history.replaceState).call(jendela.history, state, '', url);
const lokasiKini = (jendela) => `${jendela.location.pathname}${jendela.location.search}${jendela.location.hash}`;

/** Memeriksa lokasi sekarang (muat pertama, popstate, hashchange, jaring pengaman). State riwayat diteruskan apa adanya. */
function periksaLokasi(jendela) {
  segar();
  const hasil = saringBagian(jendela.location.pathname, jendela.location.search, jendela.location.hash);
  if (!hasil) return;
  asliGanti(jendela, jendela.history.state, hasil.url);
  if (hasil.rusak) hapusTitipan();
  else if (hasil.ada) titipkan({ nomor: hasil.nomor, kode: hasil.kode });
}

function bungkus(jendela, nama) {
  const asli = jendela.history[nama];
  jendela.history[nama] = function riwayatDijaga(...args) {
    // SATU konversi: string hasilnya dipakai untuk pemeriksaan dan diteruskan. URL absen (atau null) diteruskan apa adanya.
    const ada = args.length >= 3 && args[2] != null;
    const alamat = ada ? String(args[2]) : null;
    const hasil = ada ? saringUrl(alamat, jendela) : null;
    if (ada) args[2] = hasil ? hasil.url : alamat;
    const sebelum = lokasiKini(jendela);
    // Galat platform (mis. DataCloneError, SecurityError) merambat apa adanya; tidak ada yang berubah.
    const kembali = asli.apply(this, args);
    if (hasil?.rusak) hapusTitipan();
    else if (hasil?.ada) titipkan({ nomor: hasil.nomor, kode: hasil.kode });
    else if (nama === 'pushState' || lokasiKini(jendela) !== sebelum) hapusTitipan();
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
  // popstate = pindah entri: titipan lama gugur, lalu lokasi baru diperiksa. hashchange menyusul popstate pada navigasi
  // fragmen, jadi TIDAK boleh menggugurkan (hanya memeriksa).
  const saatPopstate = () => { hapusTitipan(); periksaLokasi(jendela); };
  const saatHashchange = () => periksaLokasi(jendela);
  jendela.addEventListener('popstate', saatPopstate);
  jendela.addEventListener('hashchange', saatHashchange);
  const asli = { pushState: bungkus(jendela, 'pushState'), replaceState: bungkus(jendela, 'replaceState') };
  const bungkusan = { pushState: jendela.history.pushState, replaceState: jendela.history.replaceState };
  const lepas = () => {
    jendela.removeEventListener('popstate', saatPopstate);
    jendela.removeEventListener('hashchange', saatHashchange);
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
