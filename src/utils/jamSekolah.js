// Penyiapan jam sekolah. Selama jam belum diatur, backend mencatat semua murid Hadir, jadi admin perlu diberi tahu.

export const RUTE_PENGATURAN_JAM = '/dashboard/admin-sekolah/pengaturan-jam';
export const PESAN_JAM_BELUM_DIATUR = 'Jam sekolah belum diatur, semua murid dicatat Hadir.';

const URL_RINGKASAN = '/api/v1/admin-sekolah/dasbor/ringkasan';

/**
 * Opsi kueri penanda `jam_sekolah_belum_diatur`. Hanya `true` boolean yang dianggap belum diatur: backend lama
 * tanpa endpoint atau bidang ini tidak memunculkan apa pun. Tidak diulang dan tidak ditanya ulang saat jendela
 * kembali fokus atau jaringan pulih, karena ini hanya peringatan sampingan.
 */
export function opsiJamSekolah(klien) {
  return {
    queryKey: ['jamSekolahBelumDiatur'],
    queryFn: async ({ signal } = {}) => {
      const res = await klien.get(URL_RINGKASAN, { signal });
      return res.data?.data?.jam_sekolah_belum_diatur === true;
    },
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  };
}
