// Tambahan Perangkat Ajar di atas `analisisGalatUnggah`: perilaku diputuskan dari `kode` (operasional.MD 28.3).

/** Keadaan di server yang membuat kiriman yang sama pasti ditolak lagi. */
const KODE_MENGHENTIKAN_KIRIM = new Set([
  'SUDAH_DIUNGGAH', 'UNGGAHAN_TERKUNCI', 'SEMESTER_ARSIP', 'VERSI_BERUBAH', 'WORD_SUDAH_ADA', 'BELUM_ADA_PDF',
]);
/**
 * Peringatan yang mengunci kirim: tidak boleh ditutup atau hilang karena berkas diganti, sebab kuncinya ikut
 * hilang. Jalan keluarnya memuat ulang daftar atau menutup dialog.
 */
export const galatMengunciKirim = (galat) => Boolean(galat?.hasilTidakPasti || galat?.menghentikanKirim);

/** Penolakan sementara: guru boleh mencoba lagi, web tidak mengulang sendiri. */
const KODE_SEDANG_DIPROSES = new Set(['SALIN_SEDANG_DIPROSES', 'SEMESTER_SEDANG_DIPROSES']);

const PESAN_TOTAL = 'Ukuran unggahan melebihi batas 10 MiB per permintaan.';

/**
 * @param {object} info Hasil `ekstrakInfoGalatUnggah`.
 * @param {{ gabungan?: boolean }} [opsi] `gabungan`: PDF dan Word dikirim dalam satu permintaan.
 */
export const uraiGalatPerangkat = (info, { gabungan = false } = {}) => {
  // Tanpa `kode` berarti ditolak proksi karena ukuran badan. 413 berkode lain (satu berkas, formulir) bukan batas total.
  const totalTerlampaui = info.status === 413 && (!info.kode || info.kode === 'UKURAN_TOTAL_MELEBIHI_BATAS');
  return {
    ...info,
    // Batas bawaan pembantu bersama (30 MiB) bukan batas rute ini.
    pesan: totalTerlampaui && !info.pesanServer ? PESAN_TOTAL : info.pesan,
    dapatDiulangManual: info.dapatDiulangManual || KODE_SEDANG_DIPROSES.has(info.kode),
    muatUlangDaftar: info.status === 409 || info.perluMuatUlang,
    menghentikanKirim: KODE_MENGHENTIKAN_KIRIM.has(info.kode),
    tawarkanDuaLangkah: gabungan && totalTerlampaui,
  };
};
