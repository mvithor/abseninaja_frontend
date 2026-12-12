import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import isTokenExpired from 'src/utils/isTokenExpired';
import { setDaftarPersona, setDataSekolah } from 'src/store/apps/user/userSlice';
import { jalurKonteks, sesiPresensiSaja } from 'src/apps/presensi-pegawai/sesiPresensi';
import { cakupanBacaPresensi, jalankanBacaDenganTenggat } from 'src/apps/presensi-pegawai/tenggatPresensi';

// Waktu segar sengaja sama dengan TTL cache persona di backend (60 detik): bertanya lebih
// sering tidak memberi data yang lebih baru.
const STALE_MS = 60 * 1000;

/** Kunci kueri konteks akun ini: ['konteks', idPengguna, jalur]. Dipakai juga tombol "Muat ulang status" pada panel fitur mati. */
export const kunciKonteks = (userId, accessToken) => ['konteks', userId, jalurKonteks(accessToken)];

/**
 * Satu GET konteks. Sesi presensi terbatas (`aksesPresensiWeb: "SAJA"`) hanya boleh memanggil jalur kembarnya, dan jalur itu
 * berada di belakang pembatas laju baca presensi yang sama dengan Hari Ini dan Riwayat: ia memakai tenggat yang sama
 * (selama tenggat tidak ada GET, 429 memasang tenggat). Konteks umum tidak melewati pembatas itu dan tidak ikut tenggat.
 */
export function ambilKonteks(klien, accessToken, userId) {
  const baca = async () => (await klien.get(jalurKonteks(accessToken))).data?.data;
  return sesiPresensiSaja(accessToken) ? jalankanBacaDenganTenggat(cakupanBacaPresensi(userId), baca) : baca();
}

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
    // userId di kunci: pengguna lain di browser yang sama tidak boleh memakai hasil orang sebelumnya.
    queryKey: kunciKonteks(userId, accessToken),
    queryFn: () => ambilKonteks(axiosInstance, accessToken, userId),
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
