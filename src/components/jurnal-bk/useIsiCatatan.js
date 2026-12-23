import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { aksesDitolak, belumTerbukti, cobaUlangBk, muatUlangDaftarCatatan } from './aksesBk';
import { useKunciBuka } from './useKunciBuka';

/**
 * Satu catatan dari GET /jurnal/:id (rincian, dialog, formulir ubah).
 *
 * Tanpa data awal: hanya jawaban SUKSES sejak dibuka pada sesi ini yang dipakai, cache dibuang begitu ditutup, dan isi
 * disembunyikan bila pemeriksaan ulang gagal. Penolakan 403/404 mengosongkan isi serta cache pada render yang sama.
 */
export const useIsiCatatan = ({ id, generasi }) => {
  const queryClient = useQueryClient();
  const buka = useKunciBuka(id);
  // Id yang sudah ditolak: kuerinya dimatikan, supaya cache yang dibuang tidak langsung diambil lagi tanpa henti.
  const [ditolakId, setDitolakId] = useState(null);
  const sudahDitolak = Boolean(id) && ditolakId === id;

  const kueri = useQuery({
    queryKey: ['bk-jurnal-detail', id, generasi, buka],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/jurnal/${id}`)).data?.data,
    enabled: Boolean(id) && !sudahDitolak,
    gcTime: 0,
    refetchOnWindowFocus: 'always',
    retry: cobaUlangBk,
  });
  const ditolakBaru = aksesDitolak(kueri.error);

  useEffect(() => {
    if (!id) {
      setDitolakId(null); // dibuka lagi nanti: akses diperiksa ulang
      return;
    }
    if (!ditolakBaru) return;
    setDitolakId(id);
    queryClient.removeQueries({ queryKey: ['bk-jurnal-detail', id] });
    muatUlangDaftarCatatan(queryClient);
  }, [id, ditolakBaru, queryClient]);

  const ditolak = sudahDitolak || ditolakBaru;
  const gagal = !ditolak && belumTerbukti(kueri);
  const data = ditolak || gagal ? undefined : kueri.data;
  return { data, ditolak, gagal, cobaLagi: () => kueri.refetch() };
};
