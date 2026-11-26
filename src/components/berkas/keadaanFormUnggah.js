// Fungsi murni untuk penguncian tombol dan isian form unggah.
// Pengisian form edit dari data server ada di `potretFormEdit.js`.

/**
 * Menentukan apakah tombol simpan/impor utama harus dinonaktifkan.
 * Tetap terkunci selama permintaan berlangsung (`sedangMengirim`), sesudah berhasil
 * (`sudahBerhasil`) hingga berpindah halaman, serta saat `hasilTidakPasti` belum diperiksa.
 */
export function apakahKirimTerkunci({
  sedangMengirim = false,
  sudahBerhasil = false,
  hasilTidakPasti = false,
  sudahPeriksaHasilTidakPasti = false,
} = {}) {
  return Boolean(
    sedangMengirim ||
      sudahBerhasil ||
      (hasilTidakPasti && !sudahPeriksaHasilTidakPasti)
  );
}

/**
 * Menurunkan seluruh kunci form unggah dari objek mutasi TanStack dan galat unggah terakhir.
 * - `prosesAtauSelesai`: mutasi berjalan atau sudah berhasil (tombol menampilkan proses).
 * - `isianTerkunci`: isian dan pilihan berkas tidak boleh diubah selama proses dan sesudah berhasil,
 *   agar yang tampil di layar selalu sama dengan yang terkirim.
 * - `tombolSimpanTerkunci`: penjaga kirim (termasuk saat hasil belum pasti).
 * - `terkunciHasilTidakPasti`: hasil kiriman terakhir belum dapat dipastikan.
 */
export function turunkanKunciKirim({ mutasi, galatUnggah = null } = {}) {
  const sedangMengirim = Boolean(mutasi?.isPending);
  const sudahBerhasil = Boolean(mutasi?.isSuccess);
  const hasilTidakPasti = Boolean(galatUnggah?.hasilTidakPasti);
  const prosesAtauSelesai = apakahKirimTerkunci({ sedangMengirim, sudahBerhasil });
  return {
    prosesAtauSelesai,
    isianTerkunci: prosesAtauSelesai,
    terkunciHasilTidakPasti: hasilTidakPasti,
    tombolSimpanTerkunci: apakahKirimTerkunci({ sedangMengirim, sudahBerhasil, hasilTidakPasti }),
  };
}
