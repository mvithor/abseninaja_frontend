import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import {
  badanTolak, KUNCI_SALIN_SAS, pesanDisetujui, uraiGalatKeputusan, urlSetujui, urlTolak,
} from './salinSas.js';

/**
 * Satu keputusan (setujui atau tolak) pada satu waktu. Dialog terbuka selama `target` terisi.
 * `onBerhasil(pesan)` dan `onGagal(pesan)` menampilkan hasil di halaman.
 */
export default function useKeputusanSalinSas({ onBerhasil, onGagal }) {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState(null); // { jenis: 'setujui' | 'tolak', butir }
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState('');
  // Batas waktu Retry-After per ID permintaan (ms), bertahan walau dialog ditutup atau permintaan lain juga sibuk.
  const [jeda, setJeda] = useState({});
  const [detak, setDetak] = useState(0);
  // Penjaga sinkron: ketuk ganda sebelum render berikutnya tetap satu permintaan.
  const mengirimRef = useRef(false);

  const sisaTunggu = target ? Math.max(0, Math.ceil(((jeda[target.butir.id] ?? 0) - Date.now()) / 1000)) : 0;

  // Hanya menggambar ulang hitung mundur dialog yang terbuka; sisanya dihitung dari batas waktu.
  useEffect(() => {
    if (sisaTunggu <= 0) return undefined;
    const timer = setTimeout(() => setDetak((n) => n + 1), 1000);
    return () => clearTimeout(timer);
  }, [sisaTunggu, detak]);

  const segarkan = () => queryClient.invalidateQueries({ queryKey: [KUNCI_SALIN_SAS] });

  const tutup = () => {
    setTarget(null);
    setAlasan('');
    setGalat('');
  };

  const mutation = useMutation(jagaMutasiSesi({
    mutationKey: [KUNCI_SALIN_SAS, 'keputusan'],
    // Luring langsung gagal; keputusan tidak ditahan lalu terkirim sendiri belakangan.
    networkMode: 'always',
    retry: false,
    mutationFn: async ({ jenis, id, catatan }) => (jenis === 'setujui'
      ? axiosInstance.post(urlSetujui(id))
      : axiosInstance.post(urlTolak(id), badanTolak(catatan))),
    onSuccess: (respons, { jenis }) => {
      segarkan();
      tutup();
      onBerhasil(jenis === 'setujui' ? pesanDisetujui(respons?.data?.data?.hasil) : 'Permintaan ditolak.');
    },
    onError: (err, { id }) => {
      const hasil = uraiGalatKeputusan(err);
      if (hasil.muatUlang) segarkan();
      if (hasil.tunggu) setJeda((j) => ({ ...j, [id]: Date.now() + hasil.tunggu * 1000 }));
      if (hasil.tutup) {
        tutup();
        onGagal(hasil.pesan);
      } else setGalat(hasil.pesan);
    },
    // Di opsi mutasi, bukan per panggilan: tetap dijalankan walau halaman sudah dilepas.
    onSettled: () => { mengirimRef.current = false; },
  }));

  const kirim = () => {
    if (!target || sisaTunggu > 0 || mengirimRef.current) return;
    mengirimRef.current = true;
    setGalat('');
    mutation.mutate({ jenis: target.jenis, id: target.butir.id, catatan: alasan });
  };

  return {
    target,
    buka: (jenis, butir) => {
      setAlasan('');
      setGalat('');
      setTarget({ jenis, butir });
    },
    tutup,
    kirim,
    alasan,
    setAlasan,
    galat,
    sisaTunggu,
    sibuk: mutation.isPending,
  };
}
