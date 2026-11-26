// Fungsi murni untuk keputusan state form unggah (inisialisasi sekali per id, penguncian tombol).

/**
 * Menentukan apakah form edit harus diisi ulang dari data kueri.
 * Form hanya diisi sekali per `id` agar refetch atau tombol muat ulang tidak menimpa
 * perubahan isian maupun berkas yang belum tersimpan.
 */
export function harusInisialisasiFormEdit({
  idSaatIni,
  idTerinisialisasi,
  dataTersedia = false,
  dataId,
} = {}) {
  if (!dataTersedia) return false;
  const kunci = idSaatIni == null ? '' : String(idSaatIni).trim();
  if (!kunci) return false;
  if (dataId !== undefined && dataId !== null && String(dataId).trim() !== kunci) {
    return false;
  }
  const sudah = idTerinisialisasi == null ? '' : String(idTerinisialisasi).trim();
  return kunci !== sudah;
}
