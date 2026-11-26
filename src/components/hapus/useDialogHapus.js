import { useCallback, useReducer } from 'react';
import { bacaHasilHapus } from '../../utils/penolakanHapus';
import { KEADAAN_AWAL_DIALOG_HAPUS, reducerDialogHapus } from './keadaanDialogHapus';

/**
 * Hook ringan untuk mengelola status dialog konfirmasi hapus, galat penolakan,
 * dan peringatan menetap pasca-hapus akun.
 */
export default function useDialogHapus() {
  const [state, dispatch] = useReducer(reducerDialogHapus, KEADAAN_AWAL_DIALOG_HAPUS);

  const buka = useCallback((target) => {
    dispatch({ type: 'BUKA', target });
  }, []);

  const tutup = useCallback(() => {
    dispatch({ type: 'TUTUP' });
  }, []);

  const catatGalat = useCallback((galat, opsi) => {
    dispatch({ type: 'GALAT', galat, opsi });
  }, []);

  const bersihkanGalat = useCallback(() => {
    dispatch({ type: 'BERSIHKAN_GALAT' });
  }, []);

  const catatBerhasil = useCallback((respons, opsi) => {
    const hasil = bacaHasilHapus(respons, opsi);
    dispatch({ type: 'BERHASIL', respons, opsi });
    return hasil;
  }, []);

  const bersihkanPeringatan = useCallback(() => {
    dispatch({ type: 'BERSIHKAN_PERINGATAN' });
  }, []);

  return {
    target: state.target,
    open: Boolean(state.target),
    galat: state.galat,
    peringatan: state.peringatan,
    buka,
    tutup,
    catatGalat,
    bersihkanGalat,
    catatBerhasil,
    bersihkanPeringatan,
  };
}
