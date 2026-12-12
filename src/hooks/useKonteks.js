import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import isTokenExpired from 'src/utils/isTokenExpired';
import { setDaftarPersona, setDataSekolah } from 'src/store/apps/user/userSlice';
import { jalurKonteks } from 'src/apps/presensi-pegawai/sesiPresensi';
import { sekolahDariToken } from 'src/utils/penjagaSesi';

// Waktu segar sengaja sama dengan TTL cache persona di backend (60 detik): bertanya lebih
// sering tidak memberi data yang lebih baru.
const STALE_MS = 60 * 1000;

/**
 * Menyegarkan daftar persona akun dari server (GET /api/v1/konteks) tanpa login ulang.
 * Tanpa ini, persona yang baru diberikan atau dicabut admin sekolah baru terlihat setelah
 * logout dan login lagi, karena state persona tersimpan di browser.
 *
 * Hanya informasi untuk menu dan guard di sisi tampilan. Otorisasi sebenarnya tetap diputuskan
 * server pada setiap endpoint. Gagal (jaringan, server lama yang belum punya endpoint ini)
 * tidak berdampak apa-apa: persona yang sudah ada dipertahankan. Sesi kedaluwarsa (401)
 * ditangani axiosInstance.
 *
 * Dipasang SEKALI di FullLayout, yang membungkus semua halaman dashboard.
 */
export default function useKonteks() {
  const dispatch = useDispatch();
  const { isLoggedIn, accessToken, userId } = useSelector((state) => state.user);
  const aktif = Boolean(isLoggedIn && accessToken && !isTokenExpired(accessToken));

  const { data } = useQuery({
    // Identitas otorisasi di kunci: pengguna lain, dan sekolah lain pada akun yang sama (id sekolah dari klaim token), tidak boleh
    // memakai hasil atau GET yang masih berjalan milik identitas sebelumnya; hasil hanya diterapkan untuk kunci yang memulainya.
    // Persona tidak ikut kunci: ia berubah oleh jawaban kueri ini sendiri dan akan membuat putaran ambil ulang.
    queryKey: ['konteks', userId, jalurKonteks(accessToken), sekolahDariToken(accessToken)],
    queryFn: async () => {
      // Sesi presensi terbatas (`aksesPresensiWeb: "SAJA"`) hanya boleh memanggil jalur kembarnya; router lain menjawab 403.
      const response = await axiosInstance.get(jalurKonteks(accessToken));
      return response.data?.data;
    },
    enabled: aktif,
    staleTime: STALE_MS,
    retry: false,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    if (data && Array.isArray(data.persona)) {
      dispatch(setDaftarPersona(data.persona));
    }
    // Nama sekolah, bentuk pendidikan, dan fitur aktif ikut jawaban yang sama (tanpa panggilan baru). Dibaca segar
    // tiap panggilan, jadi menimpa nilai dari login. Reducer mengabaikan bidang yang tidak ada di jawaban.
    if (data && typeof data === 'object') {
      dispatch(setDataSekolah(data));
    }
  }, [data, dispatch]);
}
