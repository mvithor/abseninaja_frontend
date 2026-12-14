// Batas `catatan_admin` pada keputusan izin (kontrak C2; server menolak lebih panjang dengan 400). Dipakai dasbor dan
// halaman ubah izin. Tanpa React.

export const CATATAN_MAKS = 500;
export const PESAN_CATATAN_PANJANG = `Catatan paling banyak ${CATATAN_MAKS} karakter. Pendekkan dulu sebelum menyimpan.`;

export const catatanTerlaluPanjang = (catatan) => String(catatan ?? '').length > CATATAN_MAKS;
