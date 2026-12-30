import { useCallback, useState } from 'react';
import usePesanAlert from 'src/hooks/usePesanAlert';

/**
 * Pesan halaman uang kantin: berhasil dan galat tidak pernah terisi bersamaan. Halaman memasang ulang <Alerts> dengan
 * `kunci` tiap pesan ditulis (juga saat dikosongkan), dan pesan berhasil lama yang masih tersimpan akan tampil lagi.
 * `tercatat` terpisah dari keduanya: hanya hilang bila ditutup petugas atau saat kiriman baru benar-benar dikirim.
 */
const usePesanUang = () => {
  const [success, isiBerhasil, kunciBerhasil] = usePesanAlert('');
  const [error, isiGalat, kunciGalat] = usePesanAlert('');

  const setSuccess = useCallback((teks) => {
    isiGalat('');
    isiBerhasil(teks);
  }, [isiBerhasil, isiGalat]);
  const setError = useCallback((teks) => {
    isiBerhasil('');
    isiGalat(teks);
  }, [isiBerhasil, isiGalat]);

  const [tercatat, setTercatat] = useState('');

  return { success, setSuccess, error, setError, tercatat, setTercatat, kunci: `${kunciBerhasil}-${kunciGalat}` };
};

export default usePesanUang;
