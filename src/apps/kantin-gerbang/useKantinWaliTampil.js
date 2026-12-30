// Butir Kantin portal orang tua: ada anak berkantin, atau (bila semua anak mati) masih ada anak pada daftar pengembalian saldo.
// Daftar itu hanya diminta saat semua anak mati, dengan kunci cache yang sama dengan halaman Kantin (`useAnakLayakRefund`).
import { useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { bolehUlang, jedaUlang, ROLE_WALI } from 'src/components/wali-data/waliConfig';
import { KANTIN_WALI_API } from 'src/apps/wali/kantin/dataKantin';
import { adaAnakBerkantin, semuaAnakMati } from './aturanKantin';

export default function useKantinWaliTampil(namaAnak) {
  const userId = useSelector((state) => state.user?.userId ?? null);
  const wali = useSelector((state) => state.user?.role === ROLE_WALI);
  const semuaMati = semuaAnakMati(namaAnak);
  const refund = useQuery({
    queryKey: ['wali-kantin', 'refund-anak', userId],
    queryFn: async () => (await axiosInstance.get(`${KANTIN_WALI_API}/pengembalian/anak`)).data?.data,
    enabled: wali && semuaMati,
    // Cukup sekali per sesi untuk menu; halaman Kantin tetap menyegarkan datanya sendiri.
    staleTime: Infinity,
    retry: bolehUlang,
    retryDelay: jedaUlang,
  });
  return adaAnakBerkantin(namaAnak) || (semuaMati && (refund.data?.items?.length ?? 0) > 0);
}
