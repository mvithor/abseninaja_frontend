// Satu-satunya sumber rata-rata nilai untuk Nilai, Penilaian, dan Tugas guru. Aturannya sama dengan LAD
// (backend `src/lad/sinkron/aturan-nilai.js`): hitung eksak dengan pecahan BigInt, bulatkan SEKALI di akhir.
import { bulatSatuDesimal } from '../../guru-lad/evaluasi/matriks.js';

const NOL = BigInt(0);
const SATU = BigInt(1);
const SERATUS = BigInt(100);

/** Bilangan bulat tak negatif (angka atau teks isian); selain itu, termasuk kosong, `null`. */
const bulat = (x) => {
  const teks = String(x ?? '').trim();
  return /^\d{1,15}$/.test(teks) ? BigInt(teks) : null;
};

const gcd = (a, b) => (b === NOL ? a : gcd(b, a % b));
const tambah = ([p, q], [r, s]) => {
  const atas = p * s + r * q;
  const bawah = q * s;
  const g = gcd(atas, bawah);
  return [atas / g, bawah / g];
};

/** Skor yang ikut dihitung: terisi (0 ikut), maks bukan 0 (kosong = 100), dan tidak melebihi maks. */
const sahkan = ({ skor, maks }) => {
  const s = bulat(skor);
  const m = maks === null || maks === undefined ? SERATUS : bulat(maks);
  return s === null || m === null || m === NOL || s > m ? null : { s, m };
};

/**
 * Rata-rata satu murid untuk satu kategori, skala 0 sampai 100, ke bawah dua desimal. Tanpa tanda KKTP: "Di bawah KKTP"
 * hanya per penilaian (lihat `statusNilai`).
 * @param {Array<{skor:(number|string|null), maks?:?number}>} daftar satu butir per penilaian. Tugas memakai `maks`
 *   tugasnya (kosong = 100); penilaian langsung tidak perlu `maks`.
 * @returns {{rata:?number, n:number}} `n` = banyak penilaian yang dihitung
 */
export function rataKategori(daftar) {
  const dihitung = (daftar ?? []).map(sahkan).filter(Boolean);
  const n = dihitung.length;
  if (n === 0) return { rata: null, n };
  const [p, q] = dihitung.reduce((jumlah, { s, m }) => tambah(jumlah, [s * SERATUS, m]), [NOL, SATU]);
  return { rata: Number((p * SERATUS) / (q * BigInt(n))) / 100, n };
}

/**
 * Rata-rata kelas untuk SATU penilaian: skor apa adanya, satu desimal, setengah ke atas.
 * @param {Array<number|string|null>} daftarSkor skor semua murid; kosong tidak dihitung, 0 dihitung
 * @param {{maks?:?number}} [opsi] skor di atas maks (kosong = 100) tidak dihitung; maks 0 berarti tidak ada
 * @returns {?number}
 */
export function rataKelas(daftarSkor, { maks } = {}) {
  const sah = (daftarSkor ?? []).map((skor) => sahkan({ skor, maks })).filter(Boolean);
  return bulatSatuDesimal(sah.reduce((jumlah, { s }) => jumlah + Number(s) * 100, 0), sah.length);
}
