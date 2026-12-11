import { useCallback, useReducer } from 'react';
import { bacaHasilHapus } from '../../utils/penolakanHapus';
import { KEADAAN_AWAL_DIALOG_HAPUS, reducerDialogHapus } from './keadaanDialogHapus';

/**
 * Hook ringan untuk mengelola status dialog konfirmasi hapus, galat penolakan,
 * dan daftar peringatan menetap pasca-hapus akun.
 * - `catatGalat(galat, opsi)` dan `catatBerhasil(respons, opsi)` menerima `opsi.idSasaran`
 *   opsional untuk mengabaikan respons lama dari sasaran lain.
 * - `daftarPeringatan` menampung semua peringatan berikut nama sasaran dan hanya dihapus lewat `bersihkanPeringatan(id?)`.
 */
export default function useDialogHapus() {
  const [state, dispatch] = useReducer(reducerDialogHapus, KEADAAN_AWAL_DIALOG_HAPUS);

  const buka = useCallback((target) => {
    dispatch({ type: 'BUKA', target });
  }, []);

  const tutup = useCallback(() => {
    dispatch({ type: 'TUTUP' });
  }, []);

  const perbaruiSasaran = useCallback((target) => {
    dispatch({ type: 'PERBARUI_SASARAN', target });
  }, []);

  const catatGalat = useCallback((galat, opsi) => {
    dispatch({ type: 'GALAT', galat, opsi, idSasaran: opsi?.idSasaran });
  }, []);

  const bersihkanGalat = useCallback(() => {
    dispatch({ type: 'BERSIHKAN_GALAT' });
  }, []);

  const catatBerhasil = useCallback((respons, opsi) => {
    const hasil = bacaHasilHapus(respons, opsi);
    dispatch({
      type: 'BERHASIL',
      respons,
      opsi,
      idSasaran: opsi?.idSasaran,
      nama: opsi?.nama,
    });
    return hasil;
  }, []);

  const bersihkanPeringatan = useCallback((id) => {
    dispatch({ type: 'BERSIHKAN_PERINGATAN', id });
  }, []);

  const peringatanTerakhir = state.daftarPeringatan.length > 0
    ? state.daftarPeringatan[state.daftarPeringatan.length - 1].teks
    : null;

  return {
    target: state.target,
    open: Boolean(state.target),
    galat: state.galat,
    daftarPeringatan: state.daftarPeringatan,
    peringatan: peringatanTerakhir,
    buka,
    tutup,
    perbaruiSasaran,
    catatGalat,
    bersihkanGalat,
    catatBerhasil,
    bersihkanPeringatan,
  };
}
