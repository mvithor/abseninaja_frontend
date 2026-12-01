// Pemilih teks menurut keadaan formulir konversi. Murni, TANPA impor, supaya diuji
// dengan node --test.
//
// Objek data halaman menulis teks keadaan aktif seperti biasa, lalu kunci
// `tanpaFormulir` menimpa HANYA teks yang berbeda saat formulir tidak aktif
// (penimpaan dangkal: sub objek ditulis lengkap).
export function pilihTeks(aktif, data) {
  const { tanpaFormulir, ...dasar } = data;
  return aktif ? dasar : { ...dasar, ...tanpaFormulir };
}
