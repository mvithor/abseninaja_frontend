// Simpanan portal wali di peramban (draf isian dan pengajuan izin terkirim) dipisah per akun: kuncinya memuat id pengguna web.
// Dua akun di peramban yang sama tidak pernah membaca simpanan satu sama lain.

export const AWALAN_DRAF = 'abseninaja_wali_draf_';
export const AWALAN_IZIN = 'abseninaja_wali_izin_terkirim';

/** Kunci draf satu bagian isian; null bila akun tidak diketahui (tidak ada yang dibaca atau ditulis). */
export const kunciDraf = (userId, siswaId, bagian) =>
  userId === null || userId === undefined ? null : `${AWALAN_DRAF}${userId}_${siswaId}_${bagian}`;

export const kunciIzin = (userId) => (userId === null || userId === undefined ? null : `${AWALAN_IZIN}:${userId}`);

/** Membuang simpanan wali milik akun lain, termasuk kunci lama tanpa id pengguna (pemiliknya tidak bisa dipastikan). */
export const bersihkanSimpananAkunLain = (userId) => {
  try {
    const simpanan = globalThis.localStorage;
    const semua = Array.from({ length: simpanan.length }, (_, i) => simpanan.key(i));
    semua.forEach((kunci) => {
      const milikWali = kunci.startsWith(AWALAN_DRAF) || kunci.startsWith(AWALAN_IZIN);
      const milikSendiri = kunci === kunciIzin(userId) || kunci.startsWith(`${AWALAN_DRAF}${userId}_`);
      if (milikWali && !milikSendiri) simpanan.removeItem(kunci);
    });
  } catch {
    // Penyimpanan diblokir: tidak ada simpanan yang bisa terbaca akun berikutnya.
  }
};
