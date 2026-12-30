import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi } from 'src/utils/cacheSesi';
import { selaraskanDraf } from 'src/apps/wali/useDraf';
import {
  anakTidakDitemukan, bersihkanBagian, bolehUlang, jedaUlang, paramsVersi, ROLE_WALI, SARINGAN_RINGKASAN, versiBagian, WALI_API,
} from './waliConfig';

export const KUNCI_ANAK = ['wali-anak'];
export const kunciData = (siswaId, userId) => ['wali-data', siswaId, userId];
/** Kunci mutasi satu bagian, supaya halaman tahu ada simpanan yang masih berjalan. */
export const kunciSimpan = (siswaId, bagian) => ['wali-simpan', siswaId, bagian];

/** Akun web yang sedang masuk. Id ikut di setiap kunci kueri; permintaan /wali/ hanya untuk peran wali. */
const useAkunWaliWeb = () => ({
  userId: useSelector((state) => state.user?.userId ?? null),
  wali: useSelector((state) => state.user?.role === ROLE_WALI),
});

/** Daftar anak milik wali yang login, beserta jumlah bagian yang sudah lengkap. */
export const useDaftarAnak = ({ ambil = true } = {}) => {
  const { userId, wali } = useAkunWaliWeb();
  return useQuery({
    queryKey: [...KUNCI_ANAK, userId],
    queryFn: async () => (await axiosInstance.get(`${WALI_API}/anak`)).data?.data || [],
    // `ambil: false` hanya membaca cache (lencana menu), tanpa permintaan.
    enabled: wali && ambil,
    staleTime: 30_000,
    retry: bolehUlang,
    retryDelay: jedaUlang,
  });
};

/** Isian pemetaan satu anak: { siswa, data, status, bagian_lengkap, total_bagian, ekskul, diperbarui_pada }. */
export const useDataAnak = (siswaId, { segar = false } = {}) => {
  const { userId, wali } = useAkunWaliWeb();
  return useQuery({
    queryKey: kunciData(siswaId, userId),
    queryFn: async () => (await axiosInstance.get(`${WALI_API}/anak/${siswaId}/data`)).data?.data || null,
    enabled: wali && Boolean(siswaId),
    staleTime: 15_000,
    retry: bolehUlang,
    retryDelay: jedaUlang,
    // Formulir isian selalu berangkat dari data yang baru diambil, supaya versinya tidak basi dari cache.
    ...(segar ? { refetchOnMount: 'always' } : {}),
  });
};

/** Anak yang sedang dilihat, disimpan di ?anak= (bertahan saat refresh). Default: anak pertama. */
export const useAnakTerpilih = ({ ambil = true } = {}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const daftar = useDaftarAnak({ ambil });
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

/**
 * Simpan satu bagian. Isian dibersihkan dulu (trim, unik) sebelum dikirim; server tetap memvalidasi ulang. `versi` yang
 * menjadi dasar isian ikut dikirim: bila sudah basi, server menjawab 409 dan tidak ada yang ditimpa.
 */
export const useSimpanBagian = (siswaId, bagianForm) => {
  const queryClient = useQueryClient();
  const { userId } = useAkunWaliWeb();
  // jagaMutasiSesi: jawaban yang tiba sesudah akun berganti tidak boleh menulis cache akun yang baru.
  return useMutation(jagaMutasiSesi({
    mutationKey: kunciSimpan(siswaId, bagianForm),
    mutationFn: async ({ bagian, nilai, versi }) =>
      (await axiosInstance.put(`${WALI_API}/anak/${siswaId}/data/${bagian}`, bersihkanBagian(bagian, nilai), { params: paramsVersi(versi) })).data,
    onSuccess: (res, { bagian, nilai }) => {
      // Berjalan juga bila formulirnya sudah dilepas. Draf hanya dibuang bila isinya sama dengan yang dikirim.
      selaraskanDraf(userId, siswaId, bagian, nilai, versiBagian(res?.data, bagian));
      // Respons memuat data terbaru: pasang langsung di cache supaya Beranda tidak berkedip memuat ulang.
      if (res?.data) queryClient.setQueryData(kunciData(siswaId, userId), res.data);
      queryClient.invalidateQueries({ queryKey: KUNCI_ANAK });
      // Ringkasan Beranda memuat kelengkapan yang sama.
      queryClient.invalidateQueries(SARINGAN_RINGKASAN);
    },
    // 404 anak = sudah tidak tertaut/aktif: buang cache supaya Beranda memuat ulang daftar yang benar.
    // (404 "Bagian data tidak ditemukan" bukan soal anak, jadi cache dibiarkan.)
    onError: (err) => {
      if (!anakTidakDitemukan(err)) return;
      queryClient.removeQueries({ queryKey: kunciData(siswaId, userId) });
      queryClient.invalidateQueries({ queryKey: KUNCI_ANAK });
      // Ringkasan Beranda masih menghitung anak yang sudah dilepas.
      queryClient.invalidateQueries(SARINGAN_RINGKASAN);
    },
  }));
};
