import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { bacaNilaiAplikasi, kunciNilaiAplikasi } from './api';
import { TANPA_KUNCI, bolehNilaiAplikasi, kelasLepas, petaTerkunci } from './aturan';

/**
 * Daftar penilaian, tautan, dan sel terkunci satu kelas. `aktif` false (tab lain) tidak mengirim apa pun. Kelas yang
 * terputus tidak punya sel terkunci (server membolehkan semuanya diubah), jadi tidak dibaca.
 */
export default function useNilaiAplikasi({
  kelasId, kelas, kemampuan, aktif,
}) {
  const qc = useQueryClient();
  const tersedia = bolehNilaiAplikasi(kelas, kemampuan);
  const dibaca = tersedia && !kelasLepas(kelas);
  const kueri = useQuery({
    queryKey: kunciNilaiAplikasi(kelasId),
    queryFn: () => bacaNilaiAplikasi(kelasId),
    enabled: aktif && dibaca,
    retry: false,
  });
  const selTerkunci = dibaca ? kueri?.data?.sel_terkunci : undefined;
  const terkunciTp = useMemo(() => (selTerkunci ? petaTerkunci(selTerkunci, 'tp') : TANPA_KUNCI), [selTerkunci]);
  const terkunciProyek = useMemo(() => (selTerkunci ? petaTerkunci(selTerkunci, 'proyek') : TANPA_KUNCI), [selTerkunci]);
  return {
    tersedia,
    data: dibaca ? kueri?.data : undefined,
    memuat: Boolean(aktif && dibaca && kueri?.isLoading),
    galat: dibaca ? kueri?.error : null,
    // Bacaan pertama yang masih terbang dibatalkan dulu; tanpa ini `refetch` hanya ikut menunggu jawaban lamanya.
    muatUlang: async () => {
      await qc.cancelQueries({ queryKey: kunciNilaiAplikasi(kelasId) });
      return kueri?.refetch?.();
    },
    terkunciTp,
    terkunciProyek,
  };
}
