import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { KUNCI_ANTREAN, uraiGalatKeputusan } from './antreanBukaKunci.js';

// Keputusan mengubah antrean sekaligus keadaan dokumen di daftar guru, detail guru, dan ringkasan dasbor.
const KUNCI_TERDAMPAK = [KUNCI_ANTREAN, 'waka-perangkat-guru-detail', 'waka-perangkat-guru-list', 'waka-perangkat-ringkasan'];

/**
 * Kirim satu keputusan (setujui atau tolak). `galat` = pesan yang tampil di dalam dialog; `onDitutup` dipakai bila
 * permintaannya sudah tidak bisa diputuskan lagi.
 */
export const useKeputusan = ({ url, pesanSukses, onSelesai, onDitutup }) => {
  const queryClient = useQueryClient();
  const [galat, setGalat] = useState('');
  // Penjaga sinkron: klik ganda sebelum render berikutnya tetap satu permintaan.
  const mengirimRef = useRef(false);
  const segarkan = () => KUNCI_TERDAMPAK.forEach((kunci) => queryClient.invalidateQueries({ queryKey: [kunci] }));

  const mutation = useMutation({
    mutationKey: ['keputusanBukaKunci'],
    // Luring langsung gagal dengan pesan; keputusan tidak ditahan lalu terkirim sendiri belakangan.
    networkMode: 'always',
    mutationFn: async (badan) => (await axiosInstance.post(url, badan)).data,
    onSuccess: (data) => {
      segarkan();
      onSelesai(data?.msg || pesanSukses);
    },
    onError: (err) => {
      const hasil = uraiGalatKeputusan(err);
      if (hasil.muatUlang) segarkan();
      if (hasil.tutup) onDitutup(hasil.pesan);
      else setGalat(hasil.pesan);
    },
    // Di opsi mutasi, bukan per panggilan: tetap dijalankan walau dialog sudah dilepas.
    onSettled: () => { mengirimRef.current = false; },
  });

  const kirim = (badan) => {
    if (mengirimRef.current) return;
    mengirimRef.current = true;
    setGalat('');
    mutation.mutate(badan);
  };

  return { kirim, galat, setGalat, sibuk: mutation.isPending };
};
