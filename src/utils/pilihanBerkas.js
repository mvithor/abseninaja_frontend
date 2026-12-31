// Pilihan berkas pada <input type="file"> yang ditolak validasi klien harus dikosongkan. Bila tidak, input tetap
// memegang berkas terlarang (files.length 1) dan memilih berkas yang sama lagi tidak memicu onChange.
// Aturan murni tanpa DOM sehingga dapat diuji di node:test.

/**
 * Hasil validasi klien menolak pilihan: `{ valid: false }` atau `false`. Hasil lain (sah, kosong, tidak ada
 * keputusan karena isian terkunci) tidak mengosongkan input.
 */
export function perluKosongkanPilihan(hasil) {
  if (hasil === false) return true;
  return Boolean(hasil) && typeof hasil === 'object' && hasil.valid === false;
}

/** Mengosongkan pilihan sebuah input berkas; aman untuk null atau objek tanpa `value`. */
export function kosongkanInputBerkas(input) {
  if (input && typeof input === 'object' && 'value' in input) input.value = '';
}

/**
 * Dipanggil di penangan onChange sesudah validasi: mengosongkan input hanya bila pilihan ditolak.
 * Mengembalikan true bila input dikosongkan.
 */
export function kosongkanBilaDitolak(input, hasil) {
  if (!perluKosongkanPilihan(hasil)) return false;
  kosongkanInputBerkas(input);
  return true;
}
