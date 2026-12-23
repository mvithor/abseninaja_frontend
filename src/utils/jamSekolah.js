// Penyiapan jam sekolah. Selama jam belum diatur, backend mencatat semua murid Hadir, jadi admin perlu diberi tahu.

export const RUTE_PENGATURAN_JAM = '/dashboard/admin-sekolah/pengaturan-jam';
export const PESAN_JAM_BELUM_DIATUR = 'Jam sekolah belum diatur, semua murid dicatat Hadir.';

export const KUNCI_JAM_BELUM_DIATUR = Object.freeze(['jamSekolahBelumDiatur']);

const URL_PENGATURAN_JAM = '/api/v1/admin-sekolah/pengaturan-jam';
const BIDANG_JAM = ['jam_masuk', 'jam_pulang', 'jam_terlambat', 'jam_alpa'];

/**
 * Opsi kueri "jam sekolah belum diatur": salah satu dari empat jam bernilai null atau kosong. Respons tanpa bidang
 * itu tidak memunculkan apa pun. Tidak diulang dan tidak ditanya ulang saat jendela kembali fokus atau jaringan
 * pulih, karena ini hanya peringatan sampingan.
 */
export function opsiJamSekolah(klien) {
  return {
    queryKey: [...KUNCI_JAM_BELUM_DIATUR],
    queryFn: async ({ signal } = {}) => {
      const res = await klien.get(URL_PENGATURAN_JAM, { signal });
      const jam = res.data?.data;
      return BIDANG_JAM.some((bidang) => jam?.[bidang] === null || jam?.[bidang] === '');
    },
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  };
}
