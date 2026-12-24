import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { badanTolak, KUNCI_SALIN_SAS, uraiGalatKeputusan, urlSetujui, urlTolak } from './salinSas.js';

/**
 * Satu keputusan (setujui atau tolak) pada satu waktu. Dialog terbuka selama `target` terisi.
 * `onBerhasil(pesan)` dan `onGagal(pesan)` menampilkan hasil di halaman.
 */
export default function useKeputusanSalinSas({ onBerhasil, onGagal }) {
  const queryClient = useQueryClient();
  const [target, setTarget] = useState(null); // { jenis: 'setujui' | 'tolak', butir }
  const [alasan, setAlasan] = useState('');
  const [galat, setGalat] = useState('');
  const [jeda, setJeda] = useState({ id: null, sisa: 0 }); // Retry-After, bertahan walau dialog ditutup.
  // Penjaga sinkron: ketuk ganda sebelum render berikutnya tetap satu permintaan.
  const mengirimRef = useRef(false);

  useEffect(() => {
    if (jeda.sisa <= 0) return undefined;
    const timer = setTimeout(() => setJeda((j) => ({ ...j, sisa: j.sisa - 1 })), 1000);
    return () => clearTimeout(timer);
  }, [jeda]);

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
    onSuccess: (_respons, { jenis }) => {
      segarkan();
      tutup();
      onBerhasil(jenis === 'setujui' ? 'Permintaan disetujui dan nilai SAS sudah disalin.' : 'Permintaan ditolak.');
    },
    onError: (err, { id }) => {
      const hasil = uraiGalatKeputusan(err);
      if (hasil.muatUlang) segarkan();
      if (hasil.tunggu) setJeda({ id, sisa: hasil.tunggu });
      if (hasil.tutup) {
        tutup();
        onGagal(hasil.pesan);
      } else setGalat(hasil.pesan);
    },
    // Di opsi mutasi, bukan per panggilan: tetap dijalankan walau halaman sudah dilepas.
    onSettled: () => { mengirimRef.current = false; },
  }));

  const sisaTunggu = target && jeda.id === target.butir.id ? jeda.sisa : 0;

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
