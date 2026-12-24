// Kueri kotak masuk pegawai web. Lonceng: satu GET berukuran tetap (limit=1) tiap dua menit, seperti ringkasan portal wali;
// daftarnya baru diminta saat panel dibuka.
// Halaman: satu GET per halaman daftar, sekaligus menyelaraskan angka lonceng. Menandai dibaca memuat ulang keduanya.
import { useRef } from 'react';
import { useSelector } from 'react-redux';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import isTokenExpired from 'src/utils/isTokenExpired';
import { sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import { jagaMutasiSesi, rekamSesi, sesiMasihSama } from 'src/utils/cacheSesi';
import {
  API_NOTIFIKASI, bolehSegarkan, ditolak, halamanBerikutnya, intervalJumlah, KUNCI_NOTIFIKASI, LIMIT_NOTIFIKASI,
  petakanDaftar,
} from './dataNotifikasi';

// Sesi presensi terbatas dan token kedaluwarsa tidak boleh memanggil rute ini.
const useSesiNotifikasi = () => {
  const user = useSelector((state) => state.user);
  const aktif = Boolean(user?.accessToken) && !isTokenExpired(user.accessToken) && !sesiPresensiSaja(user.accessToken);
  return { aktif, lingkup: [user?.userId, user?.sekolahId] };
};

const ambil = async (params, signal) => petakanDaftar((await axiosInstance.get(API_NOTIFIKASI, { params, signal })).data);

const kunciJumlah = (lingkup) => [KUNCI_NOTIFIKASI, 'jumlah', ...lingkup];
const segarkanBila = (kueri) => bolehSegarkan(kueri.state.error);

export const useJumlahBelumDibaca = () => {
  const { aktif, lingkup } = useSesiNotifikasi();
  const { data, error } = useQuery({
    queryKey: kunciJumlah(lingkup),
    queryFn: async ({ signal }) => (await ambil({ limit: 1 }, signal)).belumDibaca,
    enabled: aktif,
    retry: false,
    staleTime: 60_000,
    refetchInterval: (kueri) => intervalJumlah(kueri.state.error),
    // Kueri bergalat selalu dianggap basi: tanpa ini, fokus dan pasang ulang menembak lagi sesudah 403, 404, atau 429.
    retryOnMount: false,
    refetchOnMount: segarkanBila,
    refetchOnWindowFocus: segarkanBila,
    refetchOnReconnect: segarkanBila,
  });
  return { aktif, jumlah: ditolak(error) ? 0 : data ?? 0 };
};

export const useDaftarNotifikasi = ({ tab, belumSaja }) => {
  const { aktif, lingkup } = useSesiNotifikasi();
  const klien = useQueryClient();
  return useInfiniteQuery({
    queryKey: [KUNCI_NOTIFIKASI, 'daftar', tab, belumSaja, ...lingkup],
    queryFn: async ({ pageParam, signal }) => {
      const masihSah = rekamSesi();
      const hasil = await ambil({ tab, unread: belumSaja ? 1 : undefined, page: pageParam, limit: LIMIT_NOTIFIKASI }, signal);
      if (masihSah()) klien.setQueryData(kunciJumlah(lingkup), hasil.belumDibaca);
      return hasil;
    },
    initialPageParam: 1,
    getNextPageParam: halamanBerikutnya,
    enabled: aktif,
    retry: false,
  });
};

/** Daftar di panel lonceng: satu GET saat panel dibuka atau tabnya berganti, sekaligus menyelaraskan angka lonceng. */
export const usePanelNotifikasi = ({ belumSaja }) => {
  const { aktif, lingkup } = useSesiNotifikasi();
  const klien = useQueryClient();
  return useQuery({
    queryKey: [KUNCI_NOTIFIKASI, 'panel', belumSaja, ...lingkup],
    queryFn: async ({ signal }) => {
      const masihSah = rekamSesi();
      const hasil = await ambil({ unread: belumSaja ? 1 : undefined, limit: LIMIT_NOTIFIKASI }, signal);
      if (masihSah()) klien.setQueryData(kunciJumlah(lingkup), hasil.belumDibaca);
      return hasil;
    },
    enabled: aktif,
    retry: false,
    staleTime: 0,
    retryOnMount: false,
    refetchOnMount: segarkanBila,
    refetchOnWindowFocus: segarkanBila,
    refetchOnReconnect: segarkanBila,
  });
};

export const useTandaiNotifikasi = () => {
  const klien = useQueryClient();
  // Id yang sedang ditandai: klik beruntun tidak mengirim PATCH kedua sebelum daftar disegarkan.
  const berjalan = useRef(new Set());
  // Juga sesudah gagal (404: barisnya sudah tidak ada). Sesi atau lingkup lama tidak menyentuh cache sesi baru.
  const segarkan = async (konteks) => {
    if (konteks && sesiMasihSama(konteks.generasiSesi)) await klien.invalidateQueries({ queryKey: [KUNCI_NOTIFIKASI] });
  };
  // jagaMutasiSesi: tanpa jaringan gagal langsung, tidak mengantre lalu terkirim atas nama sesi yang berlaku kemudian.
  const satu = useMutation(jagaMutasiSesi({
    mutationFn: (id) => axiosInstance.patch(`${API_NOTIFIKASI}/${encodeURIComponent(id)}/read`),
    onSettled: async (_hasil, _galat, id, konteks) => {
      try {
        await segarkan(konteks);
      } finally {
        berjalan.current.delete(id);
      }
    },
  }));
  const semua = useMutation(jagaMutasiSesi({
    mutationFn: () => axiosInstance.post(`${API_NOTIFIKASI}/read-all`),
    onSettled: (_hasil, _galat, _variabel, konteks) => segarkan(konteks),
  }));
  const tandai = (id) => {
    if (berjalan.current.has(id)) return;
    berjalan.current.add(id);
    satu.mutate(id);
  };
  return { satu, semua, tandai };
};
