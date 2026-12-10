// Teks sapaan dasbor super admin. Tanpa kata ganti orang kedua; nama yang kosong
// atau hanya spasi dianggap tidak ada, sehingga tidak muncul "Guest" atau "undefined".
export const SAPAAN_DASAR = 'Selamat datang kembali';
export const SAPAAN_PENUTUP = 'Semoga hari ini menyenangkan';
export const ALT_GAMBAR_SAPAAN = 'Ilustrasi selamat datang';

export const sapaanSelamatDatang = (nama) => {
  const bersih = typeof nama === 'string' ? nama.trim() : '';
  return bersih ? `${SAPAAN_DASAR}, ${bersih}` : SAPAAN_DASAR;
};
