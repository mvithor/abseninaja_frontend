// Kepemilikan kunci SESI di penyimpanan bersama, diperiksa SAAT TULIS.
//
// Sesi (irisan `user`: token, akun, sekolah) disimpan di kunci sendiri, `persist:sesi`, oleh persistoid sendiri; preferensi
// tampilan ada di `persist:root` dan tidak diperiksa di sini (lihat `store/persistensi.js`). Karena itu menulis ulang
// preferensi dari tab lama (antrean, flush, migrasi) tidak pernah menyentuh sesi. Pemeriksaan di sini melindungi penulisan
// SESI itu sendiri: penulisan yang sudah terantre di Redux Persist tetap memanggil `storage.setItem` lewat pewaktunya, jadi
// pemeriksaan dipasang pada adaptor penyimpanan (`store/penyimpananBerpemilik.js`) dan berlaku untuk semua jalur tulis dan
// hapus: boot, logout, keluar paksa, `?expired`, pembaruan persona, dan penulisan tertahan sesudah tab dihentikan.
//
// Identitas yang dibandingkan SAMA untuk penjaga dan penulis: (token, id akun) ditambah id sekolah. Sekolah yang belum diketahui
// (null) pada salah satu sisi dianggap cocok; dua id yang diketahui dan berbeda berarti sesi lain (`samaIdentitas`).
//
// Aturan tulis (sinkron, pada saat tulis):
//  1. Tab yang dihentikan tidak menulis apa pun.
//  2. Isi yang ditulis harus sama dengan sesi tab ini yang berlaku SEKARANG (tulisan usang dari keadaan lama dibuang).
//  3. Kunci kosong: boleh, KECUALI isi adalah sesi yang tab ini sudah pernah baca dari penyimpanan lalu menghilang (sesi dihapus
//     tab lain, mis. logout): menulis ulangnya menghidupkan kembali sesi itu.
//  4. Kunci memuat sesi yang sama: boleh, kecuali menurunkan id sekolah yang diketahui menjadi tidak diketahui.
//  5. Kunci memuat sesi lain: boleh menimpa hanya bila itu sesi terakhir yang diketahui tab ini (tab ini pemiliknya), atau isi
//     adalah sesi baru yang dimulai tab ini (login). Penulisan kosong dari tab yang bukan pemilik terakhir dibuang.

import { bacaSesiDariPenyimpanan, identitasSesi, sekolahCocok, sekolahSesi, KUNCI_SESI } from './penjagaSesi.js';

/** Identitas dari isi mentah kunci sesi: `{ id, sekolah }`; null bila kosong, rusak, atau tanpa token. */
export const identitasDariIsi = (mentah) => {
  const sesi = bacaSesiDariPenyimpanan(mentah);
  return sesi ? { id: sesi.identitas, sekolah: sesi.sekolahId ?? null } : null;
};

/** Identitas dari state `user`: `{ id, sekolah }`; null tanpa token. */
export const identitasDariUser = (user) => {
  const id = identitasSesi(user);
  return id === null ? null : { id, sekolah: sekolahSesi(user) ?? null };
};

/** Dua identitas (atau null) menyatakan sesi yang sama: token dan akun sama, sekolah sama atau belum diketahui. */
export const samaIdentitas = (a, b) => {
  if (!a || !b) return !a && !b;
  return a.id === b.id && sekolahCocok(a.sekolah, b.sekolah);
};

export function buatKepemilikanSesi() {
  let dihentikan = false;
  let dikenal = null;
  let ditolak = false;
  let identitasSekarang = () => null;
  const pendengarDitolak = new Set();
  return {
    /** Fungsi yang mengembalikan identitas sesi tab ini yang berlaku sekarang (disalin dari store). */
    pasangIdentitasSekarang(fn) { identitasSekarang = fn; },
    hentikan() { dihentikan = true; },
    lanjutkan() { dihentikan = false; },
    sudahDihentikan: () => dihentikan,
    /** Identitas terakhir yang diketahui tab ini ada di penyimpanan (dibaca saat boot atau BERHASIL ditulis tab ini). */
    catatDikenal(identitas) { dikenal = identitas; ditolak = false; },
    ambilDikenal: () => dikenal,
    /** Perubahan lokal baru (login, rotasi token, keluar): penulisannya kembali ditunggu. */
    tandaiPerubahanLokal() { ditolak = false; },
    /**
     * Ada perubahan sesi lokal yang belum tertulis? (state tab berbeda dari yang terakhir diketahui di penyimpanan, dan
     * penulisannya belum ditolak). Penjaga tidak menganggap selisih seperti ini perubahan asing.
     */
    menungguTulis: () => !ditolak && !samaIdentitas(identitasSekarang(), dikenal),
    /** Penulisan atau penghapusan sesi tab ini ditolak atau gagal: tab harus mengikuti isi penyimpanan. */
    catatDitolak() {
      ditolak = true;
      // Ditunda satu mikrotugas: penulisan dapat terjadi di dalam reducer (aksi FLUSH), saat `store.getState()` dilarang.
      queueMicrotask(() => {
        [...pendengarDitolak].forEach((fn) => { try { fn(); } catch { /* satu pendengar tidak menahan yang lain */ } });
      });
    },
    /** @returns fungsi pencabut */
    pasangSaatDitolak(fn) { pendengarDitolak.add(fn); return () => { pendengarDitolak.delete(fn); }; },
    /** Boleh menulis `isi` bila penyimpanan kini memuat `tersimpan`? (kedua-duanya `{ id, sekolah }` atau null) */
    bolehMenulis(isi, tersimpan) {
      if (dihentikan) return false;
      if (!samaIdentitas(isi, identitasSekarang())) return false;
      if (tersimpan === null) return !(isi !== null && dikenal !== null && samaIdentitas(isi, dikenal));
      if (isi !== null && samaIdentitas(isi, tersimpan)) return !(tersimpan.sekolah != null && isi.sekolah == null);
      if (samaIdentitas(tersimpan, dikenal)) return true;
      // Penulisan kosong tidak pernah "sesi baru": tab yang bukan pemilik terakhir tidak boleh mengosongkan sesi tab lain.
      return isi !== null && !samaIdentitas(isi, dikenal);
    },
    /** Boleh menghapus kunci bila penyimpanan kini memuat `tersimpan`? */
    bolehMenghapus(tersimpan) {
      if (dihentikan) return false;
      return tersimpan === null || samaIdentitas(tersimpan, dikenal) || samaIdentitas(tersimpan, identitasSekarang());
    },
  };
}

/**
 * `localStorage.clear()` hanya bila kunci sesi tidak dimiliki sesi lain. Tanpa pemilik lain: seluruh penyimpanan dibersihkan
 * seperti semula. Dengan sesi lain di penyimpanan: dilewati (sesi itu dan preferensinya tetap).
 * @returns {boolean} true bila penyimpanan dibersihkan
 */
export function bersihkanPenyimpananBilaMilik(penyimpanan, kepemilikan, kunciSesi = KUNCI_SESI) {
  try {
    if (!kepemilikan.bolehMenghapus(identitasDariIsi(penyimpanan.getItem(kunciSesi)))) return false;
    penyimpanan.clear();
    return true;
  } catch {
    return false;
  }
}

/**
 * Menghubungkan kepemilikan ke store: identitas sekarang disalin dari store tiap perubahan, bukan dibaca saat tulis.
 * Penulisan dapat terjadi di dalam reducer (aksi FLUSH Redux Persist), saat `store.getState()` dilarang.
 */
export function hubungkanKeStore(kepemilikan, store) {
  let identitas = identitasDariUser(store.getState().user);
  store.subscribe(() => {
    const baru = identitasDariUser(store.getState().user);
    if (!samaIdentitas(baru, identitas) || (baru?.sekolah ?? null) !== (identitas?.sekolah ?? null)) kepemilikan.tandaiPerubahanLokal();
    identitas = baru;
  });
  kepemilikan.pasangIdentitasSekarang(() => identitas);
}
