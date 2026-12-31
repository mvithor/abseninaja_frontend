/**
 * Sakelar isi saldo daring lewat payment gateway di web (belum dirilis). `false`: wali tidak dapat membuat tagihan isi saldo
 * dan admin sekolah tidak dapat menutup isi saldo tunai, yaitu langkah yang memindahkan sekolah ke payment gateway. Tagihan
 * yang sudah ada tetap dapat dibuka, dan sekolah yang terlanjur tertutup tetap dapat membuka lagi isi saldo tunainya.
 * Kodenya tetap ada; ubah ke `true` untuk merilis. Ini hanya menutup jalan di web, bukan pengaman di server.
 */
export const ISI_SALDO_DARING_DIRILIS = false;
