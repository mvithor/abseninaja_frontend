// Pilihan baris per halaman rancangan: 10, 25, 50, Semua (-1, mengikuti TablePagination MUI).
export const BARIS_AWAL = 10;
export const PILIHAN_BARIS_PER_HALAMAN = Object.freeze([10, 25, 50, Object.freeze({ label: 'Semua', value: -1 })]);

const angka = (n) => n.toLocaleString('id-ID');

/** "1-10 dari 13"; kosong: "0 dari 0". `perHalaman` -1 = semua. */
export function rentangBaris({ total, halaman, perHalaman }) {
  if (!total) return '0 dari 0';
  const semua = perHalaman < 0;
  const dari = semua ? 1 : halaman * perHalaman + 1;
  const sampai = semua ? total : Math.min(total, (halaman + 1) * perHalaman);
  return `${angka(dari)}-${angka(sampai)} dari ${angka(total)}`;
}

/** Potong daftar di klien menurut halaman; -1 mengembalikan semuanya. */
export const potongHalaman = (daftar, halaman, perHalaman) => (
  perHalaman < 0 ? daftar : daftar.slice(halaman * perHalaman, (halaman + 1) * perHalaman)
);
