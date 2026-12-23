// Kirim dan batalkan permintaan buka kunci. Daftar Perangkat Ajar dimuat ulang sesudah berhasil, dan juga sesudah galat
// yang menandakan keadaan server sudah berbeda.
import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { GURU_API } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import { KUNCI_PERANGKAT_SAYA } from 'src/components/perangkat-ajar/perangkatSaya';
import { pesanGalatBukaKunci } from 'src/components/perangkat-ajar/permintaanBukaKunci';

const jalur = (dokumenId) => `${GURU_API}/perangkat-ajar/dokumen/${encodeURIComponent(dokumenId)}/minta-buka-kunci`;

const useMutasiBukaKunci = (mutationKey, mutationFn) => {
  const klien = useQueryClient();
  const muatUlang = () => klien.invalidateQueries({ queryKey: [KUNCI_PERANGKAT_SAYA] });
  return useMutation({
    mutationKey: [mutationKey],
    retry: false,
    mutationFn,
    onSuccess: muatUlang,
    onError: (error) => { if (pesanGalatBukaKunci(error).muatUlang) muatUlang(); },
  });
};

export const useKirimBukaKunci = () => useMutasiBukaKunci(
  'minta-buka-kunci',
  ({ dokumenId, alasan }) => axiosInstance.post(jalur(dokumenId), { alasan }),
);

/** @param onPesan menerima hasil pembatalan sebagai teks siap tampil. */
export const useBatalBukaKunci = (onPesan) => {
  const mutasi = useMutasiBukaKunci('batal-buka-kunci', (dokumenId) => axiosInstance.delete(jalur(dokumenId)));
  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu permintaan.
  const sedangRef = useRef(false);
  return (dokumen) => {
    if (sedangRef.current) return;
    sedangRef.current = true;
    mutasi.mutate(dokumen.id, {
      onSuccess: () => { sedangRef.current = false; onPesan('Permintaan buka kunci dibatalkan.'); },
      onError: (error) => { sedangRef.current = false; onPesan(pesanGalatBukaKunci(error).pesan); },
    });
  };
};
