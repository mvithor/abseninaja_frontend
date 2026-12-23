// Kueri angka dasbor admin. Dipakai dasbor dan setiap penulis data yang mengubah angkanya (keputusan izin, agenda,
// jadwal mapel, hari, data guru).

/** Yang berubah sesudah keputusan izin atau perubahan agenda; pemulihan absensi juga dapat mengubah keterisian sesi. */
export const KUNCI_ANGKA = Object.freeze([['dasbor', 'ringkasan'], ['dasbor', 'kehadiran'], ['dasbor', 'peta'], ['sesi-mengajar']]);

export const muatUlangAngkaDasbor = (queryClient) => {
  for (const queryKey of KUNCI_ANGKA) queryClient.invalidateQueries({ queryKey });
};

/** Data guru ditulis (tambah, impor, ubah, hapus, aktif atau nonaktif): angka di atas dan jumlah guru di kepala dasbor. */
export const muatUlangDasborGuru = (queryClient) => {
  muatUlangAngkaDasbor(queryClient);
  queryClient.invalidateQueries({ queryKey: ['jumlahGuru'] });
};
