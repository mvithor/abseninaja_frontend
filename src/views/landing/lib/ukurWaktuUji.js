// Pengukur uji "bebas ReDoS" yang tahan mesin sibuk. Hanya dipakai berkas `*.test.js`.
//
// - Yang dibandingkan dengan batas adalah waktu CPU utas ini, bukan jam dinding: menunggu giliran prosesor tidak
//   ikut terhitung. Dari tiga percobaan cukup satu yang di bawah batas, karena gangguan hanya menambah waktu.
// - Batasnya jauh di atas kinerja wajar (puluhan milidetik) dan jauh di bawah ledakan: masukan uji sepanjang
//   ratusan ribu karakter membuat pola kuadratik makan waktu detik.
// - Pola eksponensial tidak pernah selesai; `vm` menghentikannya sehingga uji gagal, bukan menggantung.
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';

export const BATAS_CPU_MS = 400;
const BATAS_HENTI_MS = 20_000;
const PERCOBAAN = 3;

const sekaliJalan = (jalankan) => {
  const awal = process.threadCpuUsage();
  runInNewContext('jalankan()', { jalankan }, { timeout: BATAS_HENTI_MS });
  const { user, system } = process.threadCpuUsage(awal);
  return (user + system) / 1000;
};

/** `ulang` melipatgandakan panggilan untuk masukan pendek, agar pola yang lambat tetap terlihat. */
export function pastikanTidakMeledak(fn, { nama = '', ulang = 1 } = {}) {
  const jalankan = () => {
    for (let i = 0; i < ulang; i += 1) fn();
  };
  let terbaik = Infinity;
  for (let i = 0; i < PERCOBAAN && terbaik >= BATAS_CPU_MS; i += 1) {
    terbaik = Math.min(terbaik, sekaliJalan(jalankan));
  }
  assert.ok(terbaik < BATAS_CPU_MS, `${nama} ${terbaik.toFixed(1)} ms CPU, batas ${BATAS_CPU_MS} ms`);
}
