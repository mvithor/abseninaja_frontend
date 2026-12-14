// Kueri angka dasbor admin. Dipakai dasbor dan setiap penulis data yang mengubah angkanya (keputusan izin, agenda).

/** Yang berubah sesudah keputusan izin atau perubahan agenda; pemulihan absensi juga dapat mengubah keterisian sesi. */
export const KUNCI_ANGKA = Object.freeze([['dasbor', 'ringkasan'], ['dasbor', 'kehadiran'], ['dasbor', 'peta'], ['dasbor', 'sesi']]);

export const muatUlangAngkaDasbor = (queryClient) => {
  for (const queryKey of KUNCI_ANGKA) queryClient.invalidateQueries({ queryKey });
};
