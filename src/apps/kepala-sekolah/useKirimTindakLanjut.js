import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  OPSI_MUTASI_TANPA_JEDA,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from '../../utils/hasilTidakPasti.js';
import { bacaGalatTulis } from './apiKepalaSekolah.js';

export const namaKunciTindakLanjut = (userId, siswaId) => `kepala-sekolah-tindak-lanjut:${userId}:${siswaId}`;

/**
 * Satu jalur tulis tindak lanjut untuk satu murid: tidak terkirim dua kali, tidak diulang otomatis, dan bila hasilnya
 * belum pasti (putus jaringan atau 5xx), kirim berikutnya dikunci sampai riwayat murid itu berhasil dimuat ulang.
 * Sesudah berhasil, hanya kueri `daftarKunciKueri` (riwayat murid itu dan daftar perlu perhatian) yang disegarkan,
 * bukan seluruh dashboard.
 */
export default function useKirimTindakLanjut({
  namaKunci, daftarKunciKueri, mutationFn, onBerhasil, onGagal,
}) {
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
