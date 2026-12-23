// Penanda dukungan server untuk layar bersama di portal Waka (kontrak waka-akses-v1). SATU-SATUNYA titik keputusannya:
// menu dan pembungkus rute membaca opsi kueri di sini. `klien` = axiosInstance (di uji: tiruan).

export const JALUR_AKSES_WAKA = '/api/v1/waka-kurikulum/akses';
export const FITUR_AKSES_WAKA = 'waka-akses-v1';
/** Server menerima `semester_id` (semester berikutnya). Tanpa penanda ini semester aktif satu-satunya konteks. */
export const FITUR_SEMESTER_WAKA = 'waka-semester-v1';

export const bacaFiturWaka = (badan) => (Array.isArray(badan?.data?.fitur) ? badan.data.fitur : []);

/** Data = daftar fitur server; `[]` bila 403 atau 404. Galat lain dibiarkan jadi galat supaya bisa dicoba lagi. */
export const opsiAksesWaka = (klien, userId) => ({
  queryKey: ['waka-akses', userId],
  queryFn: async () => {
    try {
      return bacaFiturWaka((await klien.get(JALUR_AKSES_WAKA)).data);
    } catch (galat) {
      if (galat?.response?.status === 403 || galat?.response?.status === 404) return [];
      throw galat;
    }
  },
  retry: false,
  staleTime: 5 * 60_000,
});

/** Kunci dan bentuk sama dengan menu admin dan ProtectedRoute, jadi satu permintaan dipakai bersama. */
export const opsiJurusanAktif = (klien) => ({
  queryKey: ['jurusan-fitur-status'],
  queryFn: async () => (await klien.get('/api/v1/admin-sekolah/jurusan/fitur-status')).data,
});
