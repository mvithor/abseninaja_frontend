import { useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aksesDitolak } from '../galat';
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
  // Ditolak pada muat ulang: cache masih menyimpan bacaan lama, jadi tautan dan gemboknya tidak boleh dipakai lagi.
  const ditolak = dibaca && aksesDitolak(kueri?.error);
  // 404: rute ini tidak ada di server. Panelnya disembunyikan; Nilai TP dan Proyek tetap memakai rutenya sendiri.
  const hilang = ditolak && kueri.error.response.status === 404;
  const isi = dibaca && !ditolak ? kueri?.data : undefined;
  const selTerkunci = isi?.sel_terkunci;
  const terkunciTp = useMemo(() => (selTerkunci ? petaTerkunci(selTerkunci, 'tp') : TANPA_KUNCI), [selTerkunci]);
  const terkunciProyek = useMemo(() => (selTerkunci ? petaTerkunci(selTerkunci, 'proyek') : TANPA_KUNCI), [selTerkunci]);
  return {
    tersedia: tersedia && !hilang,
    ditolak,
    data: isi,
    memuat: Boolean(aktif && dibaca && kueri?.isLoading),
    galat: dibaca && !hilang ? kueri?.error : null,
    // Bacaan pertama yang masih terbang dibatalkan dulu; tanpa ini `refetch` hanya ikut menunggu jawaban lamanya.
    muatUlang: async () => {
      await qc.cancelQueries({ queryKey: kunciNilaiAplikasi(kelasId) });
      return kueri?.refetch?.();
    },
    terkunciTp,
    terkunciProyek,
  };
}
