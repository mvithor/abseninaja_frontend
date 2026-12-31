// Penunjukan baru, dipakai "Tunjuk pengganti" dan "Pilih pengganti": pemeriksaan isian, kirim, dan pemberitahuannya.
import { useState } from 'react';
import { useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useSchoolTimezone } from '../../../hooks/useSchoolTimezone.js';
import { hariIniSekolah } from '../../../utils/waktuSekolah.js';
import { tunjukPengganti } from './api.js';
import { badanTunjuk, denganTitik, validasiTunjuk } from './aturan.js';
import muatUlangPenggantian from './muatUlangPenggantian.js';
import useKirim from './useKirim.js';

/** `muatUlangLain`: bacaan milik dialog yang ikut basi sesudah penolakan. */
export default function useTunjuk({ isian, namaAsal, kandidat, muatUlangLain, onBerhasil }) {
  const userId = useSelector((state) => state.user?.userId);
  const hariIni = hariIniSekolah(useSchoolTimezone());
  const queryClient = useQueryClient();
  const [sudahCoba, setSudahCoba] = useState(false);
  const kirim = useKirim({
    kirim: (badan) => tunjukPengganti(axiosInstance, badan),
    muatUlang: (berhasil) => {
      muatUlangPenggantian(queryClient, userId, berhasil);
      if (!berhasil) muatUlangLain?.(queryClient, userId);
    },
    berhasil: (hasil, badan) => {
      const pengganti = hasil?.pengganti?.nama || kandidat.terpilih?.nama || '-';
      const asal = hasil?.guru_asal?.nama || namaAsal || '-';
      const dilewati = hasil?.dilewati_terisi?.length ?? 0;
      const teks = denganTitik(`${pengganti} menggantikan ${asal}`);
      onBerhasil(badan.tanggal, dilewati ? `${teks} ${dilewati} jam pelajaran dilewati karena sudah diisi.` : teks);
    },
  });

  return {
    kirim,
    galat: sudahCoba ? validasiTunjuk(isian, hariIni) : {},
    simpan: () => {
      setSudahCoba(true);
      if (Object.keys(validasiTunjuk(isian, hariIni)).length === 0) kirim.kirim(badanTunjuk(isian));
    },
  };
}
