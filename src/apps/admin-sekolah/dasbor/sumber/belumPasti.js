// Izin yang hasil keputusannya belum pasti. Hidup di luar halaman (keluar lalu masuk lagi tetap terkunci), milik sesi
// masuk yang mengirimnya, dan hanya dilepas oleh GET daftar yang berhasil sesudah penguncian.
import { ambilGenerasiSesi } from '../../../../utils/cacheSesi.js';

const peta = new Map();

export const kunciBelumPasti = (kunci, jenis, sejak = Date.now()) => {
  peta.set(kunci, { jenis, sejak, generasi: ambilGenerasiSesi() });
};

export const adalahBelumPasti = (kunci) => peta.get(kunci)?.generasi === ambilGenerasiSesi();

/** `diperbarui`: waktu data per jenis terakhir diterima dari server. @returns true bila ada yang dilepas. */
export function lepasYangTerbaca(diperbarui) {
  let berubah = false;
  for (const [kunci, isi] of peta) {
    if (isi.generasi !== ambilGenerasiSesi() || diperbarui[isi.jenis] > isi.sejak) {
      peta.delete(kunci);
      berubah = true;
    }
  }
  return berubah;
}
