// Satu cara mengirim untuk semua dialog guru piket: tanpa kirim ganda, pesan server apa adanya, jeda 429, dan "hasil
// tidak pasti" yang sama dengan layar lain. Sesudah gagal yang membuat daftar di layar bisa basi, datanya dimuat ulang.
import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ambilGenerasiSesi, jagaMutasiSesi } from '../../../utils/cacheSesi.js';
import { OPSI_MUTASI_TANPA_JEDA } from '../../../utils/hasilTidakPasti.js';
import { bacaGalat, pesanGalatTulis } from '../../presensi-pegawai/apiPresensiPegawai.js';
import useJedaTombol from '../../presensi-pegawai/useJedaTombol.js';

// Tenggat jeda 429 penulisan, per sesi masuk: dialog yang dibuka ulang tetap menunggu sisa jeda yang sama. `hormati429` di
// api.js hanya menahan paling lama 30 detik, sedangkan Retry-After batas tulis bisa jauh lebih panjang.
const tenggatTulis = new Map();
const sisaJedaTulis = () => Math.max(0, (tenggatTulis.get(ambilGenerasiSesi()) ?? 0) - Date.now());

// Hanya kode 409 ini yang berarti daftar, jadwal, atau kandidat di layar sudah basi.
const KODE_BASI = new Set([
  'SUDAH_ADA_PENGGANTI', 'SESI_SUDAH_TERISI', 'SESI_LEWAT_JENDELA', 'PENGGANTI_BENTROK', 'PENGGANTI_TIDAK_SAH',
  'JAM_BUKAN_KBM', 'SEMESTER_TERKUNCI', 'PIKET_SUDAH_ADA',
]);
const TANPA_GALAT = Object.freeze({ teks: '', menetap: false });

export default function useKirim({ kirim, berhasil, muatUlang }) {
  const [galat, setGalat] = useState(TANPA_GALAT);
  const sedangKirim = useRef(false);
  const { sisaDetik, mulaiJeda } = useJedaTombol();

  useEffect(() => {
    const sisa = sisaJedaTulis();
    if (sisa > 0) mulaiJeda(sisa);
  }, [mulaiJeda]);

  const mutasi = useMutation(jagaMutasiSesi({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: kirim,
    onSuccess: (hasil, variabel) => {
      muatUlang(true);
      berhasil(hasil, variabel);
    },
    onError: (err) => {
      const info = bacaGalat(err);
      setGalat({ teks: pesanGalatTulis(info), menetap: info.hasilTidakPasti });
      if (info.jedaMs) {
        tenggatTulis.set(ambilGenerasiSesi(), Date.now() + info.jedaMs);
        mulaiJeda(info.jedaMs);
      }
      if (info.hasilTidakPasti || info.status === 404 || (info.status === 409 && KODE_BASI.has(info.kode))) muatUlang(false);
    },
    onSettled: () => { sedangKirim.current = false; },
  }));

  return {
    galat: galat.teks,
    // Peringatan "hasil tidak pasti" tidak hilang hanya karena isian disentuh: sampai kirim berikutnya atau dialog ditutup.
    hapusGalat: () => setGalat((lama) => (lama.menetap ? lama : TANPA_GALAT)),
    mengirim: mutasi.isPending,
    sisaDetik,
    kirim: (variabel) => {
      if (sedangKirim.current || mutasi.isPending || sisaDetik > 0 || sisaJedaTulis() > 0) return;
      sedangKirim.current = true;
      setGalat(TANPA_GALAT);
      mutasi.mutate(variabel);
    },
  };
}
