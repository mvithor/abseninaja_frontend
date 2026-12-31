import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi, rekamSesi } from 'src/utils/cacheSesi';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { invalidasiJurnal } from './jurnalConfig';
import { tanpaIsiRahasia } from './aksesBk';
import { useKueriPrivat } from './useKueriPrivat';

// Izin baca catatan rahasia: koordinator meminta, penulis (anggota) memutuskan atau mencabut.

/**
 * { masuk: permintaan yang menunggu keputusan saya, keluar: permintaan saya sebagai koordinator }. Berisi nama murid, judul,
 * dan alasan, jadi hanya jawaban sukses pada pembukaan ini; `data` kosong bila pemeriksaan ulangnya gagal (useKueriPrivat).
 */
export const useDaftarAksesRahasia = () =>
  useKueriPrivat({
    kunci: ['bk-akses-rahasia'],
    saringan: null,
    queryFn: async () => {
      const data = (await axiosInstance.get(`${BK_API}/akses-rahasia`)).data?.data;
      return { masuk: (data?.masuk || []).map(tanpaIsiRahasia), keluar: (data?.keluar || []).map(tanpaIsiRahasia) };
    },
    staleTime: 30_000,
  });

export const useAksesRahasiaMutations = ({ onSuccess, onError } = {}) => {
  const queryClient = useQueryClient();
  // Satu kunci untuk ketiga aksi: kiriman kedua ditahan selagi yang pertama menunggu, sebelum tombol sempat nonaktif.
  const sedangKirim = useRef(false);
  const sekali = (mutasi) => ({
    ...mutasi,
    mutate: (isi) => {
      if (sedangKirim.current) return;
      sedangKirim.current = true;
      mutasi.mutate(isi);
    },
  });
  const opsi = {
    onSettled: () => { sedangKirim.current = false; },
    onSuccess: (res) => {
      invalidasiJurnal(queryClient);
      onSuccess?.(res?.msg);
    },
    onError: (err) => {
      // 409: status izin sudah berubah (mis. penulis memutuskan lebih dulu); segarkan catatan & banner.
      if (err?.response?.status === 409) invalidasiJurnal(queryClient);
      onError?.(err?.response?.data?.msg || 'Terjadi kesalahan, silakan coba lagi');
    },
  };

  const terikatSesi = () => ({ sesiMasihSama: rekamSesi() });
  const minta = useMutation(jagaMutasiSesi({
    mutationFn: async ({ id, alasan }) =>
      (await axiosInstance.post(`${BK_API}/jurnal/${id}/akses`, { alasan }, terikatSesi())).data,
    ...opsi,
  }));
  const putuskan = useMutation(jagaMutasiSesi({
    mutationFn: async ({ id, keputusan }) =>
      (await axiosInstance.patch(`${BK_API}/jurnal/${id}/akses`, { keputusan }, terikatSesi())).data,
    ...opsi,
  }));
  // Penulis: cabut izin yang sudah diberikan. Koordinator: batalkan permintaan yang belum diputuskan.
  const cabut = useMutation(jagaMutasiSesi({
    mutationFn: async ({ id }) => (await axiosInstance.delete(`${BK_API}/jurnal/${id}/akses`, terikatSesi())).data,
    ...opsi,
  }));

  return {
    minta: sekali(minta),
    putuskan: sekali(putuskan),
    cabut: sekali(cabut),
    isPending: minta.isPending || putuskan.isPending || cabut.isPending,
  };
};
