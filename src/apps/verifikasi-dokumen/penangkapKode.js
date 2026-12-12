// Penangkap kode cek VD-W. Kode dari QR ada di fragmen URL (`#kode=...`). Fragmen harus hilang dari URL SEBELUM router
// membaca lokasi, karena `history.replaceState` tidak memberi tahu BrowserRouter: bila router sempat membaca, `useLocation().hash`
// menyimpan kode di memorinya sampai navigasi berikutnya.
//
// Cara kerja:
// - `pasangPenangkapKode()` dipanggil saat `Router.jsx` dimuat (sebelum `BrowserRouter` dibuat, jadi sebelum lokasi dibaca)
//   dan sekaligus menangkap fragmen pada muat pertama. Pendengar `popstate` dan `hashchange` didaftarkan lebih dulu daripada
//   milik router, sehingga navigasi yang hanya mengganti fragmen (tempel tautan baru, mundur, maju) juga dibersihkan sebelum
//   router membaca lokasi barunya.
// - Fragmen pada jalur `/verifikasi/:nomor` SELALU dikosongkan (state riwayat idx/key dipertahankan). Bila memuat parameter
//   `kode`, kodenya dititipkan satu kali di sini dan pelanggan (hook halaman) diberi tahu.
// - Titipan diambil SEKALI (`ambil`) oleh halaman untuk nomor yang sama, lalu hilang dari modul ini. Titipan yang tidak
//   diambil (halaman tidak sempat dimuat) kedaluwarsa. Tidak ada redux, penyimpanan peramban, atau atribut DOM.

import { adaParameterKode, bacaKodeDariFragmen } from './aturanVerifikasi.js';

const POLA_JALUR = /^\/verifikasi\/([^/]+)\/?$/;
export const UMUR_TITIPAN_MS = 2 * 60 * 1000;

let titipan = null; // { nomor, kode | null, waktu }
let pasangan = null; // { jendela, lepas }
const pelanggan = new Set();

const dekode = (segmen) => {
  try {
    return decodeURIComponent(segmen);
  } catch {
    return null;
  }
};

const segar = () => {
  if (titipan && Date.now() - titipan.waktu > UMUR_TITIPAN_MS) titipan = null;
  return titipan;
};

function tangkap(jendela) {
  const { pathname, hash } = jendela.location;
  const cocok = POLA_JALUR.exec(pathname);
  if (!cocok || !hash) return;
  // Kosongkan segera, apa pun isinya. State riwayat dipertahankan agar idx dan key router tetap.
  jendela.history.replaceState(jendela.history.state, '', pathname);
  if (!adaParameterKode(hash)) return;
  titipan = { nomor: dekode(cocok[1]), kode: bacaKodeDariFragmen(hash), waktu: Date.now() };
  [...pelanggan].forEach((fn) => fn());
}

/**
 * Memasang penangkap pada `jendela` dan menangkap fragmen yang sudah ada. Idempoten untuk jendela yang sama.
 * Mengembalikan fungsi pelepas (hanya untuk uji): mencabut pendengar dan membuang titipan.
 */
export function pasangPenangkapKode(jendela = typeof window === 'undefined' ? undefined : window) {
  if (!jendela?.history || !jendela.location) return () => {};
  if (pasangan?.jendela === jendela) return pasangan.lepas;
  pasangan?.lepas();
  const pendengar = () => tangkap(jendela);
  jendela.addEventListener('popstate', pendengar);
  jendela.addEventListener('hashchange', pendengar);
  const lepas = () => {
    jendela.removeEventListener('popstate', pendengar);
    jendela.removeEventListener('hashchange', pendengar);
    titipan = null;
    if (pasangan?.lepas === lepas) pasangan = null;
  };
  pasangan = { jendela, lepas };
  tangkap(jendela);
  return lepas;
}

export const penangkapKode = {
  /** Jaring pengaman bila penangkap belum terpasang saat halaman dipasang: menangkap fragmen yang masih ada di URL. */
  tangkapSekarang() {
    const jendela = pasangan?.jendela ?? (typeof window === 'undefined' ? undefined : window);
    if (jendela?.history && jendela.location) tangkap(jendela);
  },
  /** Ada kode sah yang menunggu untuk nomor ini? (tanpa mengambilnya) */
  adaTertunda(nomor) {
    const t = segar();
    return Boolean(t && t.kode && t.nomor === nomor);
  },
  /** Mengambil titipan untuk nomor ini sekali pakai: `{ kode }` (kode null = fragmen rusak) atau undefined. */
  ambil(nomor) {
    const t = segar();
    if (!t || t.nomor !== nomor) return undefined;
    titipan = null;
    return { kode: t.kode };
  },
  langgan(fn) {
    pelanggan.add(fn);
    return () => { pelanggan.delete(fn); };
  },
};
