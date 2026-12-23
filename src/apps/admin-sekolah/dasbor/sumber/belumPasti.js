// Izin yang hasil keputusannya belum pasti. Hidup di luar halaman (keluar lalu masuk lagi tetap terkunci) dan milik sesi
// masuk yang mengirimnya. Dilepas hanya bila daftar menunjukkan status lain, atau GET yang DIMULAI sesudah
// `JEDA_PASTI_MS` sejak keputusan dikirim sudah menjawab: sebelum itu "Menunggu" bisa berarti server belum selesai.
import { ambilGenerasiSesi } from '../../../../utils/cacheSesi.js';

export const JEDA_PASTI_MS = 60_000;
/** Jarak percobaan berikutnya bila pemeriksaan sesudah batas itu gagal. */
export const ULANG_PERIKSA_MS = 15_000;

const peta = new Map();

export const kunciBelumPasti = (kunci, { jenis, id }, dikirim = Date.now()) => {
  peta.set(kunci, { jenis, id, periksaPada: dikirim + JEDA_PASTI_MS, generasi: ambilGenerasiSesi() });
};

export const adalahBelumPasti = (kunci) => peta.get(kunci)?.generasi === ambilGenerasiSesi();

/** Kunci milik sesi sekarang sebagai `[kunci, isi]`; milik sesi lain dibuang. */
export function daftarBelumPasti() {
  for (const [kunci, isi] of peta) if (isi.generasi !== ambilGenerasiSesi()) peta.delete(kunci);
  return [...peta];
}

export const lepasBelumPasti = (kunci) => { peta.delete(kunci); };
