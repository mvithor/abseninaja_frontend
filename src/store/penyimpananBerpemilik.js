// Adaptor penyimpanan Redux Persist untuk KUNCI SESI: memeriksa kepemilikan pada saat tulis dan hapus (lihat
// `utils/kepemilikanSesi.js`) dan memakai penyimpanan SINKRON bergaya localStorage supaya pemeriksaan dan penulisan terjadi dalam
// satu langkah tanpa giliran di antaranya. Setiap akses penyimpanan dilindungi: penyimpanan yang melempar (SecurityError,
// kuota) tidak menghentikan logout atau pembersihan sesi, dan kepemilikan baru HANYA dicatat sesudah operasi berhasil.
//
// Preferensi tampilan memakai `buatPenyimpananPolos` (kunci `persist:preferensi`, tanpa pemeriksaan): tulisan preferensi tidak
// pernah menyentuh kunci sesi (`persist:root`).
//
// Kegagalan tulis (kuota penuh, akses ditolak) dibedakan dari konflik pemilik: setelah `setItem` melempar, penyimpanan dibaca
// ulang. Bila memuat sesi LAIN, itu konflik (`catatDitolak`, tab mengikuti penyimpanan); bila kosong atau memuat sesi yang
// sama, itu kegagalan penyimpanan (`catatGagalTulis`): sesi tetap di memori dan tab tidak dihentikan.

import { KUNCI_SESI } from '../utils/penjagaSesi.js';
import { identitasDariIsi, samaIdentitas } from '../utils/kepemilikanSesi.js';

/** Penyimpanan kosong untuk lingkungan tanpa localStorage atau yang menolaknya. */
const penyimpananKosong = Object.freeze({ getItem: () => null, setItem: () => {}, removeItem: () => {}, clear: () => {} });

/** localStorage bila dapat dipakai, selain itu penyimpanan kosong. Akses getter yang melempar ditangkap. */
export function ambilPenyimpananSinkron() {
  try {
    const s = globalThis.localStorage;
    return s && typeof s.getItem === 'function' ? s : penyimpananKosong;
  } catch {
    return penyimpananKosong;
  }
}

/** Penyimpanan Redux Persist tanpa pemeriksaan kepemilikan, untuk kunci preferensi. Galat penyimpanan ditelan. */
export function buatPenyimpananPolos(sinkron) {
  return {
    getItem: async (kunci) => { try { return sinkron.getItem(kunci); } catch { return null; } },
    setItem: async (kunci, nilai) => { try { sinkron.setItem(kunci, nilai); } catch { /* kuota atau ditolak */ } },
    removeItem: async (kunci) => { try { sinkron.removeItem(kunci); } catch { /* ditolak */ } },
  };
}

/**
 * @param {{ getItem: Function, setItem: Function, removeItem: Function }} sinkron
 * @param {ReturnType<import('../utils/kepemilikanSesi.js').buatKepemilikanSesi>} kepemilikan
 */
export function buatPenyimpananBerpemilik(sinkron, kepemilikan, kunciSesi = KUNCI_SESI) {
  const bacaTersimpan = () => {
    try {
      return { ok: true, nilai: sinkron.getItem(kunciSesi) };
    } catch {
      return { ok: false, nilai: null };
    }
  };
  return {
    getItem: async (kunci) => {
      let isi = null;
      try {
        isi = sinkron.getItem(kunci);
      } catch {
        return null;
      }
      if (kunci === kunciSesi) kepemilikan.catatDikenal(identitasDariIsi(isi));
      return isi;
    },
    setItem: async (kunci, nilai) => {
      if (kunci !== kunciSesi) {
        try { sinkron.setItem(kunci, nilai); } catch { /* kuota atau ditolak */ }
        return;
      }
      const idIsi = identitasDariIsi(nilai);
      const tersimpan = bacaTersimpan();
      if (!kepemilikan.bolehMenulis(idIsi, tersimpan.ok ? identitasDariIsi(tersimpan.nilai) : null)) {
        kepemilikan.catatDitolak();
        return;
      }
      try {
        sinkron.setItem(kunci, nilai);
      } catch {
        // Kuota penuh atau ditolak: penyimpanan tetap berisi yang lama, jadi kepemilikan tidak berpindah. Konflik pemilik
        // dibuktikan oleh isi penyimpanan, dibandingkan dengan pemilik terakhir yang diketahui tab ini (`dikenal`, yaitu sesi
        // yang PERNAH tersimpan): sesi lain di kunci, atau sesi yang pernah tersimpan lalu menghilang (logout di tab lain).
        // Kunci yang masih berisi sesi lama milik tab ini sendiri (rotasi token yang gagal ditulis) dan kunci yang sejak awal
        // kosong (login yang belum pernah tersimpan) hanya kegagalan penyimpanan: sesi tetap di memori.
        const kini = bacaTersimpan();
        const idKini = kini.ok ? identitasDariIsi(kini.nilai) : null;
        const dikenal = kepemilikan.ambilDikenal();
        const sesiLain = idKini !== null && !samaIdentitas(idKini, idIsi) && !samaIdentitas(idKini, dikenal);
        const sesiHilang = kini.ok && idKini === null && dikenal !== null;
        if (sesiLain || sesiHilang) kepemilikan.catatDitolak();
        else kepemilikan.catatGagalTulis();
        return;
      }
      kepemilikan.catatDikenal(idIsi);
    },
    removeItem: async (kunci) => {
      if (kunci !== kunciSesi) {
        try { sinkron.removeItem(kunci); } catch { /* ditolak */ }
        return;
      }
      const tersimpan = bacaTersimpan();
      if (!kepemilikan.bolehMenghapus(tersimpan.ok ? identitasDariIsi(tersimpan.nilai) : null)) {
        kepemilikan.catatDitolak();
        return;
      }
      try {
        sinkron.removeItem(kunci);
      } catch {
        // Penghapusan ditolak penyimpanan: bukan konflik pemilik. State tab sudah kosong; tab tidak dimuat ulang.
        kepemilikan.catatGagalTulis();
        return;
      }
      kepemilikan.catatDikenal(null);
    },
  };
}
