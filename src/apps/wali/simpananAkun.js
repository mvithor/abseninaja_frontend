// Simpanan portal wali di peramban. Draf isian (sessionStorage, per tab) dan pengajuan izin terkirim (localStorage) dipisah
// per akun: kuncinya memuat id pengguna web. Keduanya dibuang saat sesi akun berakhir atau berganti.

export const AWALAN_DRAF = 'abseninaja_wali_draf_';
export const AWALAN_IZIN = 'abseninaja_wali_izin_terkirim';

/** Kunci draf satu bagian isian; null bila akun tidak diketahui (tidak ada yang dibaca atau ditulis). */
export const kunciDraf = (userId, siswaId, bagian) =>
  userId === null || userId === undefined ? null : `${AWALAN_DRAF}${userId}_${siswaId}_${bagian}`;

export const kunciIzin = (userId) => (userId === null || userId === undefined ? null : `${AWALAN_IZIN}:${userId}`);

/** Membuang kunci yang lolos `buang` dari satu area penyimpanan; area yang diblokir dilewati. */
const bersihkan = (area, buang) => {
  try {
    const simpanan = globalThis[area];
    Array.from({ length: simpanan.length }, (_, i) => simpanan.key(i)).filter(buang).forEach((k) => simpanan.removeItem(k));
  } catch {
    // Penyimpanan diblokir: tidak ada simpanan yang bisa terbaca akun berikutnya.
  }
};

/** Semua draf di tab ini, termasuk draf bentuk lama di localStorage. */
export const hapusSemuaDraf = () => {
  bersihkan('sessionStorage', (k) => k.startsWith(AWALAN_DRAF));
  bersihkan('localStorage', (k) => k.startsWith(AWALAN_DRAF));
};

/** Daftar izin terkirim milik satu akun. */
export const hapusIzinAkun = (userId) => bersihkan('localStorage', (k) => k === kunciIzin(userId));

/** Daftar izin terkirim semua akun (dipakai bila tidak ada sesi sama sekali). */
export const hapusSemuaIzin = () => bersihkan('localStorage', (k) => k.startsWith(AWALAN_IZIN));

/** Membuang simpanan wali milik akun lain, termasuk kunci lama tanpa id pengguna (pemiliknya tidak bisa dipastikan). */
export const bersihkanSimpananAkunLain = (userId) => {
  bersihkan('sessionStorage', (k) => k.startsWith(AWALAN_DRAF) && !k.startsWith(`${AWALAN_DRAF}${userId}_`));
  bersihkan('localStorage', (k) => k.startsWith(AWALAN_DRAF) || (k.startsWith(AWALAN_IZIN) && k !== kunciIzin(userId)));
};
