import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { MOBILE_API, TAJUK_PILIH_ANAK } from 'src/components/wali-mobile/mobileConfig';

/**
 * Menulis isian kontak ke tautan anak lain, satu per satu (wali-pilih-anak-v1). Hanya dipakai bila server menerbitkan
 * fiturnya. Hasilnya nama anak yang belum ikut berubah; `masihSah` menghentikan penyalinan bila akun berganti. Cache akun
 * dibatalkan sekali sesudah semuanya, sehingga jumlah permintaan baca tidak mengikuti jumlah anak.
 */
const useSalinKontak = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ tujuan, kiriman, masihSah }) => {
      const gagal = [];
      for (const r of tujuan) {
        if (!masihSah()) break;
        try {
          await axiosMobile.put(`${MOBILE_API}/akun/update`, kiriman, { headers: TAJUK_PILIH_ANAK, params: { siswa_id: r.siswa_id } });
        } catch {
          gagal.push(r.nama_siswa);
        }
      }
      return gagal;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['wali-mobile', 'akun'] }),
  });
};

export default useSalinKontak;
