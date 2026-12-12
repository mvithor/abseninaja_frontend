// Kepemilikan kunci sesi di penyimpanan bersama, diperiksa SAAT TULIS.
//
// `persistor.pause()` hanya mencegah pembaruan berikutnya; penulisan yang SUDAH terantre di Redux Persist tetap memanggil
// `storage.setItem` lewat pewaktunya. Tab yang sudah dihentikan, atau tab tanpa sesi dengan penulisan kosong yang terantre,
// karena itu dapat menimpa sesi baru milik tab lain. Pemeriksaan di sini dipasang pada adaptor penyimpanan
// (`store/penyimpananBerpemilik.js`), jadi SEMUA jalur tulis dan hapus kunci sesi memakainya: boot, logout, keluar paksa,
// `?expired`, pembaruan persona, dan penulisan tertahan sesudah tab dihentikan.
//
// Identitas yang dibandingkan = (token, id akun) dari `identitasSesi`. Aturan tulis (sinkron, pada saat tulis):
//  1. Tab yang dihentikan tidak menulis apa pun.
//  2. Isi yang ditulis harus sama dengan sesi tab ini yang berlaku SEKARANG (tulisan usang dari keadaan lama dibuang).
//  3. Bila penyimpanan memuat sesi lain: boleh menimpa hanya bila itu sesi yang terakhir diketahui tab ini (tab ini pemiliknya),
//     atau isi yang ditulis adalah sesi baru yang dimulai tab ini (login). Penulisan kosong dari tab yang tidak pernah
//     memiliki sesi di penyimpanan itu dibuang.

import { bacaSesiDariPenyimpanan, identitasSesi } from './penjagaSesi.js';

/** Identitas sesi dari isi mentah kunci persist; null bila kosong, rusak, atau tanpa token. */
export const identitasDariIsi = (mentah) => bacaSesiDariPenyimpanan(mentah)?.identitas ?? null;

export function buatKepemilikanSesi() {
  let dihentikan = false;
  let dikenal = null;
  let identitasSekarang = () => null;
  return {
    /** Fungsi yang mengembalikan identitas sesi tab ini yang berlaku sekarang (dibaca dari store). */
    pasangIdentitasSekarang(fn) { identitasSekarang = fn; },
    hentikan() { dihentikan = true; },
    lanjutkan() { dihentikan = false; },
    sudahDihentikan: () => dihentikan,
    /** Identitas terakhir yang diketahui tab ini ada di penyimpanan (dibaca saat boot atau ditulis tab ini). */
    catatDikenal(identitas) { dikenal = identitas; },
    ambilDikenal: () => dikenal,
    /** Boleh menulis `identitasIsi` bila penyimpanan kini memuat `identitasTersimpan`? */
    bolehMenulis(identitasIsi, identitasTersimpan) {
      if (dihentikan) return false;
      if (identitasIsi !== identitasSekarang()) return false;
      if (identitasTersimpan === identitasIsi || identitasTersimpan === null) return true;
      if (identitasTersimpan === dikenal) return true;
      // Penulisan kosong tidak pernah "sesi baru": tab yang bukan pemilik terakhir tidak boleh mengosongkan sesi milik tab lain.
      return identitasIsi !== null && identitasIsi !== dikenal;
    },
    /** Boleh menghapus kunci bila penyimpanan kini memuat `identitasTersimpan`? */
    bolehMenghapus(identitasTersimpan) {
      if (dihentikan) return false;
      return identitasTersimpan === null || identitasTersimpan === dikenal || identitasTersimpan === identitasSekarang();
    },
  };
}

/**
 * `localStorage.clear()` hanya bila kunci sesi tidak dimiliki sesi lain. Tanpa pemilik lain: seluruh penyimpanan dibersihkan
 * seperti semula. Dengan sesi lain di penyimpanan: dilewati (sesi itu dan preferensinya tetap).
 * @returns {boolean} true bila penyimpanan dibersihkan
 */
export function bersihkanPenyimpananBilaMilik(penyimpanan, kepemilikan, kunciSesi = 'persist:root') {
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
  let identitas = identitasSesi(store.getState().user);
  store.subscribe(() => { identitas = identitasSesi(store.getState().user); });
  kepemilikan.pasangIdentitasSekarang(() => identitas);
}
