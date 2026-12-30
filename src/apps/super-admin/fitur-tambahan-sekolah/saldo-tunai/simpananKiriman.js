// Keadaan pencatatan tunai yang harus bertahan lebih lama daripada halamannya: kiriman yang masih berjalan dan hasil yang belum
// dibaca, serta catatan yang perintah menyerahkan uangnya sudah pernah tampil (`tuntas`), per sekolah. Halaman yang ditinggalkan lalu dibuka lagi membaca keadaan yang sama, sehingga murid yang POST-nya belum
// dijawab tidak dapat dikirim lagi dan peringatannya tidak hilang. Hanya di memori, dan dikosongkan setiap generasi sesi naik.

import { useCallback, useSyncExternalStore } from 'react';
import { daftarkanPendengarGenerasi } from '../../../../utils/cacheSesi.js';
import { terapkanHasil } from './saldoTunai.js';

const KOSONG = Object.freeze({ berjalan: Object.freeze([]), hasil: Object.freeze([]), tuntas: Object.freeze([]) });
const perSekolah = new Map();
const pendengar = new Set();

const beritahu = () => [...pendengar].forEach((fn) => fn());
const ubah = (sekolahId, perubahan) => {
  perSekolah.set(sekolahId, { ...ambilKeadaan(sekolahId), ...perubahan });
  beritahu();
};

export const ambilKeadaan = (sekolahId) => perSekolah.get(sekolahId) ?? KOSONG;

export const kirimanMurid = (sekolahId, siswaId) => ambilKeadaan(sekolahId).berjalan.find((k) => k.siswaId === siswaId) ?? null;

let nomorTerakhir = 0;
/** Pengenal kiriman di tab ini: hasil disimpan per kiriman, bukan per murid. */
export const nomorKirimanBaru = () => { nomorTerakhir += 1; return nomorTerakhir; };

/** Menandai kiriman berjalan. @returns false bila murid itu masih punya kiriman yang belum dijawab. */
export function mulaiKiriman(sekolahId, kiriman) {
  if (kirimanMurid(sekolahId, kiriman.siswaId)) return false;
  ubah(sekolahId, { berjalan: [...ambilKeadaan(sekolahId).berjalan, kiriman] });
  return true;
}

/** Dibandingkan per objek: jawaban sesi lama tidak melepas kiriman sesi baru untuk murid yang sama. */
export function akhiriKiriman(sekolahId, kiriman) {
  const { berjalan } = ambilKeadaan(sekolahId);
  if (berjalan.includes(kiriman)) ubah(sekolahId, { berjalan: berjalan.filter((k) => k !== kiriman) });
}

export const catatHasil = (sekolahId, catatan) => ubah(sekolahId, terapkanHasil(ambilKeadaan(sekolahId), catatan));

export const tutupHasil = (sekolahId, catatan) => (
  ubah(sekolahId, { hasil: ambilKeadaan(sekolahId).hasil.filter((lain) => lain !== catatan) })
);

/** Menandai catatan sedang diperiksa. @returns catatan bertanda, atau null bila sudah diperiksa atau sudah tidak ada. */
export function mulaiPeriksa(sekolahId, catatan) {
  const { hasil } = ambilKeadaan(sekolahId);
  if (catatan.memeriksa || !hasil.includes(catatan)) return null;
  const bertanda = { ...catatan, memeriksa: true };
  ubah(sekolahId, { hasil: hasil.map((lain) => (lain === catatan ? bertanda : lain)) });
  return bertanda;
}

/** Mengganti catatan bertanda dengan hasil periksanya; diabaikan bila catatannya sudah diganti hasil lain selama diperiksa. */
export function selesaiPeriksa(sekolahId, bertanda, baru) {
  if (ambilKeadaan(sekolahId).hasil.includes(bertanda)) catatHasil(sekolahId, baru);
}

daftarkanPendengarGenerasi(() => {
  perSekolah.clear();
  beritahu();
});

const langgan = (fn) => {
  pendengar.add(fn);
  return () => { pendengar.delete(fn); };
};

export function useKeadaanKiriman(sekolahId) {
  const ambil = useCallback(() => ambilKeadaan(sekolahId), [sekolahId]);
  return useSyncExternalStore(langgan, ambil, ambil);
}
