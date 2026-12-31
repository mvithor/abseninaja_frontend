// Form ubah pegawai, murid, dan wali ikut mengirim email yang dibacanya. Salinan lama di cache harus dibuang sesudah
// email diubah lewat menu Pengguna, kalau tidak menyimpan form itu dapat mengembalikan email lama.
const KUNCI_SALINAN_AKUN = [
  'PegawaiGuru', 'PegawaiStaf', 'pegawaiGuru', 'pegawaiStaf', 'siswa', 'wali-siswa', 'waliSiswa-filter',
];

export function segarkanSesudahUbahPengguna(queryClient, kunciDaftar) {
  queryClient.invalidateQueries({ queryKey: [kunciDaftar] });
  for (const kunci of KUNCI_SALINAN_AKUN) queryClient.removeQueries({ queryKey: [kunci] });
}
