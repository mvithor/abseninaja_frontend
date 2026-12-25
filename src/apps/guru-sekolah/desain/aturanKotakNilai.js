// Aturan murni kotak nilai: status isian dan kotak tujuan saat berpindah dengan Enter atau panah.
import { bacaAngka } from '../penilaian-bersama/aturanNilai.js';

/**
 * Status satu isian. Angka sah = bilangan bulat 0..maks atau kosong (aturan `bacaAngka`); KKTP dibandingkan apa adanya.
 * `pesan` wajib ditampilkan pemakai di dekat kotak, karena warna bukan satu-satunya tanda.
 */
export function statusNilai(teks, { kktp = null, maks = 100 } = {}) {
  const { angka, galat } = bacaAngka(teks, maks);
  if (galat) return { sah: false, angka: null, bawah: false, pesan: `Isi 0 sampai ${maks}` };
  const bawah = angka !== null && kktp !== null && kktp !== undefined && angka < Number(kktp);
  return { sah: true, angka, bawah, pesan: bawah ? 'Di bawah KKTP' : '' };
}

/** `arah` 1 = berikutnya, -1 = sebelumnya. Kotak yang mati dilewati; di ujung daftar hasilnya `null`. */
export function tetanggaKotak(daftar, sekarang, arah) {
  const mulai = daftar.indexOf(sekarang);
  if (mulai < 0) return null;
  for (let i = mulai + arah; i >= 0 && i < daftar.length; i += arah) {
    if (!daftar[i].disabled) return daftar[i];
  }
  return null;
}
