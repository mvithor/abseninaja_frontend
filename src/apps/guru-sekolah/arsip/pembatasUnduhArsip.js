// Cermin pembatas server: satu unduhan serentak per akun untuk SEMUA unduhan arsip (rekap mapel, rekap ekskul
// guru, dan rekap ekskul admin sekolah), ditambah jeda `Retry-After`. Hidup di luar komponen supaya jeda bertahan saat pindah halaman,
// dan terikat pada sesi masuk: ganti akun membebaskannya.
import { penyimpanKunciHasilTidakPasti } from '../../../utils/hasilTidakPasti.js';

export function buatPembatasUnduh({
  sesi = () => penyimpanKunciHasilTidakPasti.sesi(),
  langgananSesi = (fn) => penyimpanKunciHasilTidakPasti.langgan(fn),
  sekarang = () => Date.now(),
} = {}) {
  let giliran = null;
  let jeda = null;
  const pendengar = new Set();
  const beritahu = () => { pendengar.forEach((fn) => fn()); };
  const milikSesiIni = (isi) => (isi && isi.sesi === sesi() ? isi : null);
  const jedaSampai = () => milikSesiIni(jeda)?.sampai ?? 0;

  return {
    berjalan: () => milikSesiIni(giliran)?.kunci ?? null,
    jedaSampai,
    /** Sinkron: klik kedua pada tick yang sama sudah ditolak. @returns tiket atau `null`. */
    mulai(kunci) {
      if (milikSesiIni(giliran) || sekarang() < jedaSampai()) return null;
      giliran = Object.freeze({ kunci, sesi: sesi() });
      beritahu();
      return giliran;
    },
    selesai(tiket) {
      if (!tiket || giliran !== tiket) return;
      giliran = null;
      beritahu();
    },
    tunda(tiket, detik) {
      if (tiket.sesi !== sesi()) return;
      // Jawaban yang datang belakangan dengan jeda lebih pendek tidak boleh memangkas jeda yang masih berjalan.
      jeda = { sampai: Math.max(jedaSampai(), sekarang() + detik * 1000), sesi: tiket.sesi };
      beritahu();
    },
    langgan(fn) {
      pendengar.add(fn);
      const lepasSesi = langgananSesi(fn);
      return () => { pendengar.delete(fn); lepasSesi(); };
    },
  };
}

export const pembatasUnduhArsip = buatPembatasUnduh();
