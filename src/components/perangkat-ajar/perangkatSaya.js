// Jawaban `GET /guru/perangkat-ajar`, dipakai halaman Perangkat Ajar Saya dan dashboard guru (satu kunci cache,
// jadi bentuk datanya harus sama).

export const KUNCI_PERANGKAT_SAYA = 'guru-perangkat-saya';

/**
 * `kemampuan` hanya dikirim backend yang menerima Word (operasional.MD 28.3). Tanpa `lampiran_word`, semua hal Word
 * disembunyikan dan field `sumber` tidak dikirim.
 */
export const bacaPerangkatSaya = (badan) => ({
  penugasan: Array.isArray(badan?.data) ? badan.data : [],
  lampiranWord: Array.isArray(badan?.kemampuan) && badan.kemampuan.includes('lampiran_word'),
  // Tanpa `finalisasi`, unggahan langsung terkirim dan tidak ada draf (28.15.8).
  finalisasi: Array.isArray(badan?.kemampuan) && badan.kemampuan.includes('finalisasi'),
});
