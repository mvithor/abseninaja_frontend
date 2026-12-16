// Kueri kotak masuk guru web. Lonceng: satu GET berukuran tetap (limit=1) tiap dua menit, seperti ringkasan portal wali.
// Halaman: satu GET per halaman daftar. Menandai dibaca memuat ulang keduanya.
import { useSelector } from 'react-redux';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import isTokenExpired from 'src/utils/isTokenExpired';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import {
  API_NOTIFIKASI, halamanBerikutnya, intervalJumlah, KUNCI_NOTIFIKASI, LIMIT_NOTIFIKASI, petakanDaftar,
} from './dataNotifikasi';

// Sesi presensi terbatas dan token kedaluwarsa tidak boleh memanggil rute ini.
const useSesiNotifikasi = () => {
  const user = useSelector((state) => state.user);
  const aktif = Boolean(user?.accessToken) && !isTokenExpired(user.accessToken) && !sesiPresensiSaja(user.accessToken);
  return { aktif, lingkup: [user?.userId, user?.sekolahId] };
};

const ambil = async (params) => petakanDaftar((await axiosInstance.get(API_NOTIFIKASI, { params })).data);

export const useJumlahBelumDibaca = () => {
  const { aktif, lingkup } = useSesiNotifikasi();
  const { data } = useQuery({
    queryKey: [KUNCI_NOTIFIKASI, 'jumlah', ...lingkup],
    queryFn: async () => (await ambil({ limit: 1 })).belumDibaca,
    enabled: aktif,
    retry: false,
    staleTime: 60_000,
    refetchInterval: (kueri) => intervalJumlah(kueri.state.error),
  });
  return { aktif, jumlah: data ?? 0 };
};

export const useDaftarNotifikasi = ({ tab, belumSaja }) => {
  const { aktif, lingkup } = useSesiNotifikasi();
  return useInfiniteQuery({
    queryKey: [KUNCI_NOTIFIKASI, 'daftar', tab, belumSaja, ...lingkup],
    queryFn: ({ pageParam }) => ambil({ tab, unread: belumSaja ? 1 : undefined, page: pageParam, limit: LIMIT_NOTIFIKASI }),
    initialPageParam: 1,
    getNextPageParam: halamanBerikutnya,
    enabled: aktif,
    retry: false,
  });
};

export const useTandaiNotifikasi = () => {
  const klien = useQueryClient();
  // Juga sesudah gagal: 404 berarti barisnya sudah tidak ada di server.
  const onSettled = () => klien.invalidateQueries({ queryKey: [KUNCI_NOTIFIKASI] });
  const satu = useMutation({
    mutationFn: (id) => axiosInstance.patch(`${API_NOTIFIKASI}/${encodeURIComponent(id)}/read`), onSettled, retry: false,
  });
  const semua = useMutation({ mutationFn: () => axiosInstance.post(`${API_NOTIFIKASI}/read-all`), onSettled, retry: false });
  return { satu, semua };
};
