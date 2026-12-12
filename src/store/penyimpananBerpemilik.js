// Adaptor penyimpanan Redux Persist yang memeriksa kepemilikan kunci sesi pada saat tulis dan hapus (lihat
// `utils/kepemilikanSesi.js`). Memakai penyimpanan SINKRON bergaya localStorage supaya pemeriksaan dan penulisan terjadi
// dalam satu langkah tanpa giliran di antaranya. Kunci lain melewati adaptor tanpa pemeriksaan.

import { KUNCI_PERSIST } from '../utils/penjagaSesi.js';
import { identitasDariIsi } from '../utils/kepemilikanSesi.js';

/** Penyimpanan kosong untuk lingkungan tanpa localStorage atau yang menolaknya. */
const penyimpananKosong = Object.freeze({ getItem: () => null, setItem: () => {}, removeItem: () => {} });

/** localStorage bila dapat dipakai, selain itu penyimpanan kosong. */
export function ambilPenyimpananSinkron() {
  try {
    const s = globalThis.localStorage;
    return s && typeof s.getItem === 'function' ? s : penyimpananKosong;
  } catch {
    return penyimpananKosong;
  }
}

/**
 * @param {{ getItem: Function, setItem: Function, removeItem: Function }} sinkron
 * @param {ReturnType<import('../utils/kepemilikanSesi.js').buatKepemilikanSesi>} kepemilikan
 */
export function buatPenyimpananBerpemilik(sinkron, kepemilikan, kunciSesi = KUNCI_PERSIST) {
  const idTersimpan = () => {
    try {
      return identitasDariIsi(sinkron.getItem(kunciSesi));
    } catch {
      return null;
    }
  };
  return {
    getItem: async (kunci) => {
      const isi = sinkron.getItem(kunci);
      if (kunci === kunciSesi) kepemilikan.catatDikenal(identitasDariIsi(isi));
      return isi;
    },
    setItem: async (kunci, nilai) => {
      if (kunci === kunciSesi) {
        const idIsi = identitasDariIsi(nilai);
        if (!kepemilikan.bolehMenulis(idIsi, idTersimpan())) return;
        kepemilikan.catatDikenal(idIsi);
      }
      sinkron.setItem(kunci, nilai);
    },
    removeItem: async (kunci) => {
      if (kunci === kunciSesi) {
        if (!kepemilikan.bolehMenghapus(idTersimpan())) return;
        kepemilikan.catatDikenal(null);
      }
      sinkron.removeItem(kunci);
    },
  };
}
