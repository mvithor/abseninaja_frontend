import { useMemo } from 'react';
import useGenerasiSesi from 'src/hooks/useGenerasiSesi';

let urutanBuka = 0;

/**
 * Potongan kunci kueri untuk data privat: baru pada tiap pembukaan (`id` berganti atau layar dipasang) dan tiap generasi
 * sesi. Cache pada kunci itu kosong, jadi yang tampil selalu jawaban SUKSES dari pembukaan ini: saat luring, galat
 * jaringan, atau 500 salinan lama milik pembukaan atau komponen lain tidak pernah ikut. Pakai bersama `gcTime: 0`.
 */
export const useKunciBuka = (id) => {
  const generasi = useGenerasiSesi();
  return useMemo(() => {
    urutanBuka += 1;
    return `buka-${generasi}-${id}-${urutanBuka}`;
  }, [id, generasi]);
};
