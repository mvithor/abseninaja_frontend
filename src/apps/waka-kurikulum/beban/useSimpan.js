// Penyimpanan kedua dialog atur: satu kali kirim, tanpa antrean dan tanpa ulang otomatis, lalu muat ulang yang terdampak.
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import { muatUlangAngkaDasbor } from '../../admin-sekolah/kunciAngkaDasbor.js';
import { pesanGalatTulis } from './apiBeban.js';

/** Kueri lain yang menampilkan pengampu atau jadwal: dimuat ulang sesudah menyimpan, juga bila hasilnya belum pasti. */
const AKAR_TERDAMPAK = ['beban-mengajar', 'jadwal-mapel-paged', 'guru-mapel-paged', 'guruOptions', 'takenPerDay'];

export function useSimpan(kirim, onBerhasil) {
  const klien = useQueryClient();
  const muatUlang = () => {
    AKAR_TERDAMPAK.forEach((akar) => klien.invalidateQueries({ queryKey: [akar] }));
    muatUlangAngkaDasbor(klien);
  };
  const mutasi = useMutation(jagaMutasiSesi({
    mutationFn: kirim,
    onSuccess: () => { muatUlang(); onBerhasil(); },
    onError: muatUlang,
  }));
  return {
    simpan: () => { if (!mutasi.isPending) mutasi.mutate(); },
    sibuk: mutasi.isPending,
    galat: mutasi.isError ? pesanGalatTulis(mutasi.error) : null,
  };
}
