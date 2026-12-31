// Kueri satu kotak masuk web. Lonceng: satu GET berukuran tetap (limit=1) tiap dua menit, seperti ringkasan portal wali;
// daftarnya baru diminta saat panel dibuka.
// Halaman: satu GET per halaman daftar, sekaligus menyelaraskan angka lonceng. Menandai dibaca memuat ulang keduanya.
import { useRef } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi, rekamSesi, sesiMasihSama } from 'src/utils/cacheSesi';
import { bolehSegarkan, halamanBerikutnya, intervalJumlah, LIMIT_NOTIFIKASI, petakanDaftar } from './kotakMasuk';

const segarkanBila = (kueri) => bolehSegarkan(kueri.state.error);

/**
 * `api`: rute kotak masuk; `kunci`: awalan kunci cache; `useSesi`: hook yang memberi `{ aktif, lingkup }` (boleh tidaknya
 * memanggil rute, dan pemilik cache). `tahanDaftar`: daftar yang ditolak tidak diminta ulang karena fokus atau sambung ulang.
 */
export default function buatHookNotifikasi({ api, kunci, useSesi, tahanDaftar = false }) {
  const ambil = async (params, signal) => petakanDaftar((await axiosInstance.get(api, { params, signal })).data);
  const kunciJumlah = (lingkup) => [kunci, 'jumlah', ...lingkup];

  /** `belumAda`: rutenya tidak ada di server. `terjawab`: server sudah menjawab sekali, berhasil atau gagal. */
  const useJumlahBelumDibaca = () => {
    const { aktif, lingkup } = useSesi();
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
    return {
      aktif,
      jumlah: [401, 403, 404].includes(error?.response?.status) ? 0 : data ?? 0,
      belumAda: error?.response?.status === 404,
      terjawab: data !== undefined || Boolean(error),
    };
  };

  const useDaftarNotifikasi = ({ tab, belumSaja }) => {
    const { aktif, lingkup } = useSesi();
    const klien = useQueryClient();
    return useInfiniteQuery({
      queryKey: [kunci, 'daftar', tab, belumSaja, ...lingkup],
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
      ...(tahanDaftar && { refetchOnWindowFocus: segarkanBila, refetchOnReconnect: segarkanBila }),
    });
  };

  /** Daftar di panel lonceng: satu GET saat panel dibuka atau tabnya berganti, sekaligus menyelaraskan angka lonceng. */
  const usePanelNotifikasi = ({ belumSaja }) => {
    const { aktif, lingkup } = useSesi();
    const klien = useQueryClient();
    return useQuery({
      queryKey: [kunci, 'panel', belumSaja, ...lingkup],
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

  const useTandaiNotifikasi = () => {
    const klien = useQueryClient();
    // Id yang sedang ditandai: klik beruntun tidak mengirim PATCH kedua sebelum daftar disegarkan.
    const berjalan = useRef(new Set());
    // Juga sesudah gagal (404: barisnya sudah tidak ada). Sesi atau lingkup lama tidak menyentuh cache sesi baru.
    const segarkan = async (konteks) => {
      if (konteks && sesiMasihSama(konteks.generasiSesi)) await klien.invalidateQueries({ queryKey: [kunci] });
    };
    // jagaMutasiSesi: tanpa jaringan gagal langsung, tidak mengantre lalu terkirim atas nama sesi yang berlaku kemudian.
    const satu = useMutation(jagaMutasiSesi({
      mutationFn: (id) => axiosInstance.patch(`${api}/${encodeURIComponent(id)}/read`),
      onSettled: async (_hasil, _galat, id, konteks) => {
        try {
          await segarkan(konteks);
        } finally {
          berjalan.current.delete(id);
        }
      },
    }));
    const semua = useMutation(jagaMutasiSesi({
      mutationFn: () => axiosInstance.post(`${api}/read-all`),
      onSettled: (_hasil, _galat, _variabel, konteks) => segarkan(konteks),
    }));
    const tandai = (id) => {
      if (berjalan.current.has(id)) return;
      berjalan.current.add(id);
      satu.mutate(id);
    };
    return { satu, semua, tandai };
  };

  return { useJumlahBelumDibaca, useDaftarNotifikasi, usePanelNotifikasi, useTandaiNotifikasi };
}
