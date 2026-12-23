import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { aksesDitolak, cobaUlangBk, dataSegar, muatUlangDaftarCatatan } from './aksesBk';

/**
 * Satu catatan dari GET /jurnal/:id.
 *
 * `privat` (catatan rahasia dan formulir ubah): tanpa data awal, hanya jawaban server sejak dibuka yang dipakai, dan
 * cache dibuang begitu ditutup. Penolakan 403/404 mengosongkan isi serta cache pada render yang sama.
 */
export const useIsiCatatan = ({ id, generasi, awal, privat }) => {
  const queryClient = useQueryClient();
  // Id yang sudah ditolak: kuerinya dimatikan, supaya cache yang dibuang tidak langsung diambil lagi tanpa henti.
  const [ditolakId, setDitolakId] = useState(null);
  const sudahDitolak = Boolean(id) && ditolakId === id;

  const kueri = useQuery({
    queryKey: ['bk-jurnal-detail', id, generasi],
    queryFn: async () => (await axiosInstance.get(`${BK_API}/jurnal/${id}`)).data?.data,
    enabled: Boolean(id) && !sudahDitolak,
    // Sesudah ditolak, data awal tidak boleh mengisi cache lagi.
    initialData: privat || sudahDitolak ? undefined : awal,
    gcTime: privat ? 0 : undefined,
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
  const data = ditolak ? undefined : privat ? dataSegar(kueri) : kueri.data;
  return { data, ditolak, gagal: !ditolak && !data && Boolean(kueri.isError), cobaLagi: () => kueri.refetch() };
};
