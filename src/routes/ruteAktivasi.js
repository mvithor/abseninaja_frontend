// Daftar jalur halaman aktivasi akun:
// - /aktivasi/:token      : mitra industri (jalur web)
// - /auth/aktivasi/:token : wali murid (tautan yang dibuat backend)
export const JALUR_AKTIVASI = [
  '/aktivasi/:token',
  '/auth/aktivasi/:token',
];

export const buatRuteAktivasi = (element) =>
  JALUR_AKTIVASI.map((path) => ({ path, element }));
