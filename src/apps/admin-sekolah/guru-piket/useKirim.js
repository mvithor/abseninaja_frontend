// Satu cara mengirim untuk semua dialog guru piket: tanpa kirim ganda, pesan server apa adanya, jeda 429, dan "hasil
// tidak pasti" yang sama dengan layar lain. Sesudah gagal yang membuat daftar di layar bisa basi, datanya dimuat ulang.
import { useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import { OPSI_MUTASI_TANPA_JEDA } from '../../../utils/hasilTidakPasti.js';
import { bacaGalat, pesanGalatTulis } from '../../presensi-pegawai/apiPresensiPegawai.js';
import useJedaTombol from '../../presensi-pegawai/useJedaTombol.js';

export default function useKirim({ kirim, berhasil, muatUlang }) {
  const [galat, setGalat] = useState('');
  const sedangKirim = useRef(false);
  const { sisaDetik, mulaiJeda } = useJedaTombol();

  const mutasi = useMutation(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: kirim,
    onSuccess: (hasil, variabel) => {
      muatUlang(true);
      berhasil(hasil, variabel);
    },
    onError: (err) => {
      const info = bacaGalat(err);
      setGalat(pesanGalatTulis(info));
      if (info.jedaMs) mulaiJeda(info.jedaMs);
      // 404 dan 409: keadaan di server sudah lain daripada yang tampil.
      if (info.hasilTidakPasti || info.status === 404 || info.status === 409) muatUlang(false);
    },
    onSettled: () => { sedangKirim.current = false; },
  }));

  return {
    galat,
    hapusGalat: () => setGalat(''),
    mengirim: mutasi.isPending,
    sisaDetik,
    kirim: (variabel) => {
      if (sedangKirim.current || mutasi.isPending || sisaDetik > 0) return;
      sedangKirim.current = true;
      setGalat('');
      mutasi.mutate(variabel);
    },
  };
}
