import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosMobile from 'src/components/wali-mobile/apiMobile';
import { MOBILE_API, TAJUK_PILIH_ANAK } from 'src/components/wali-mobile/mobileConfig';

/** Menulis isian kontak ke tautan anak tertentu (wali-pilih-anak-v1). Hanya dipakai bila server menerbitkan fiturnya. */
const useSalinKontak = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ siswaId, kiriman }) => axiosMobile
      .put(`${MOBILE_API}/akun/update`, kiriman, { headers: TAJUK_PILIH_ANAK, params: { siswa_id: siswaId } })
      .then((r) => r.data),
    onSettled: () => qc.invalidateQueries({ queryKey: ['wali-mobile', 'akun'] }),
  });
};

export default useSalinKontak;
