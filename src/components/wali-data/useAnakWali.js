import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { anakTidakDitemukan, bersihkanBagian, bolehUlang, WALI_API } from './waliConfig';

export const KUNCI_ANAK = ['wali-anak'];
export const kunciData = (siswaId) => ['wali-data', siswaId];

/** Daftar anak milik wali yang login, beserta jumlah bagian yang sudah lengkap. */
export const useDaftarAnak = () =>
  useQuery({
    queryKey: KUNCI_ANAK,
    queryFn: async () => (await axiosInstance.get(`${WALI_API}/anak`)).data?.data || [],
    staleTime: 30_000,
    retry: bolehUlang,
  });

/** Isian pemetaan satu anak: { siswa, data, status, bagian_lengkap, total_bagian, ekskul, diperbarui_pada }. */
export const useDataAnak = (siswaId) =>
  useQuery({
    queryKey: kunciData(siswaId),
    queryFn: async () => (await axiosInstance.get(`${WALI_API}/anak/${siswaId}/data`)).data?.data || null,
    enabled: Boolean(siswaId),
    staleTime: 15_000,
    retry: bolehUlang,
  });

/** Anak yang sedang dilihat, disimpan di ?anak= (bertahan saat refresh). Default: anak pertama. */
export const useAnakTerpilih = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const daftar = useDaftarAnak();
  const list = useMemo(() => daftar.data || [], [daftar.data]);
  const dariUrl = searchParams.get('anak');
  const anak = list.find((a) => a.id === dariUrl) || list[0] || null;

  // URL membawa anak yang bukan milik wali ini (atau kosong): rapikan ke anak pertama.
  useEffect(() => {
    if (list.length && dariUrl && !list.some((a) => a.id === dariUrl)) {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.delete('anak');
        return next;
      }, { replace: true });
    }
  }, [list, dariUrl, setSearchParams]);

  const setAnakId = (id) =>
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id && id !== list[0]?.id) next.set('anak', id);
      else next.delete('anak');
      return next;
    }, { replace: true });

  return { list, anak, anakId: anak?.id || null, setAnakId, isLoading: daftar.isLoading, isError: daftar.isError, error: daftar.error, refetch: daftar.refetch };
};

/** Simpan satu bagian. Isian dibersihkan dulu (trim, unik) sebelum dikirim; server tetap memvalidasi ulang. */
export const useSimpanBagian = (siswaId) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ bagian, nilai }) =>
      (await axiosInstance.put(`${WALI_API}/anak/${siswaId}/data/${bagian}`, bersihkanBagian(bagian, nilai))).data,
    onSuccess: (res) => {
      // Respons memuat data terbaru: pasang langsung di cache supaya Beranda tidak berkedip memuat ulang.
      if (res?.data) queryClient.setQueryData(kunciData(siswaId), res.data);
      queryClient.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
    // 404 anak = sudah tidak tertaut/aktif: buang cache supaya Beranda memuat ulang daftar yang benar.
    // (404 "Bagian data tidak ditemukan" bukan soal anak, jadi cache dibiarkan.)
    onError: (err) => {
      if (!anakTidakDitemukan(err)) return;
      queryClient.removeQueries({ queryKey: kunciData(siswaId) });
      queryClient.invalidateQueries({ queryKey: KUNCI_ANAK });
    },
  });
};
