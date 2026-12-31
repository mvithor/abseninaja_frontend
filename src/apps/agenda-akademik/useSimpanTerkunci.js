import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  OPSI_MUTASI_TANPA_JEDA,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from '../../utils/hasilTidakPasti.js';
import { bacaGalatTulis } from './apiAgendaAkademik.js';

/**
 * Satu jalur tulis untuk satu halaman daftar: tidak terkirim dua kali, tidak diulang otomatis, dan bila hasilnya
 * belum pasti, tulis berikutnya dikunci sampai daftar berhasil dimuat ulang.
 */
export default function useSimpanTerkunci({ namaKunci, daftarKunciKueri, mutationFn, onBerhasil, onGagal }) {
  const queryClient = useQueryClient();
  const kunci = useKunciHasilTidakPasti(namaKunci, { daftarKunciKueri });
  const sedangKirim = useRef(false);
  const segarkan = () => daftarKunciKueri.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
  // Jawaban yang tiba sesudah ganti akun diabaikan.
  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  const mutasi = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn,
    onSuccess: (hasil, isi, konteks) => {
      if (!sesiSama(konteks)) return;
      kunci.catatHasil({ hasilTidakPasti: false, sesi: konteks.sesiKunci });
      segarkan();
      onBerhasil(hasil, isi);
    },
    onError: (err, isi, konteks) => {
      if (!sesiSama(konteks)) return;
      const info = bacaGalatTulis(err);
      kunci.catatHasil({ hasilTidakPasti: info.hasilTidakPasti, pesan: info.pesan, sesi: konteks.sesiKunci });
      if (info.usang) segarkan();
      onGagal(info, isi);
    },
    onSettled: () => { sedangKirim.current = false; },
  });

  const kirim = (isi) => {
    if (sedangKirim.current || kunci.terkunci) return;
    sedangKirim.current = true;
    mutasi.mutate(isi);
  };

  return { kirim, mengirim: mutasi.isPending, kunci };
}
