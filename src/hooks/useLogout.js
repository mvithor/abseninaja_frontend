import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { persistor } from 'src/store/Store';
import { clearUser } from 'src/store/apps/user/userSlice';
import isTokenExpired from 'src/utils/isTokenExpired';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { keluarMobile } from 'src/components/wali-mobile/apiMobile';

// Satu-satunya jalur logout untuk seluruh layout.
// Sesi LOKAL diakhiri tanpa menunggu server, supaya tombol Logout tidak pernah macet dan selama server belum
// menjawab tidak ada lagi yang dapat dikirim atas nama akun ini. Permintaan pencabutan membawa tokennya sendiri.
const useLogout = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const { accessToken, deviceId } = useSelector((state) => state.user);

  return useCallback(async () => {
    const pencabutan = accessToken && !isTokenExpired(accessToken)
      ? axiosInstance
        .delete('/api/v1/logout', {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(deviceId ? { 'x-device-id': deviceId } : {}),
          },
          timeout: 5000,
        })
        .catch((error) => {
          console.error('Logout di server gagal, sesi lokal tetap dibersihkan:', error?.message || error);
        })
      : null;

    // Sesi API mobile wali (fitur pemantauan) ikut dicabut tanpa ditunggu; tokennya dibaca sekarang,
    // sebelum penyimpanan dibersihkan. Tidak ada sesi = tidak ada panggilan.
    const pencabutanMobile = keluarMobile();

    queryClient.clear();
    // Kunci hasil belum pasti memuat nama dari sesi ini; tidak boleh terbawa ke akun berikutnya.
    penyimpanKunciHasilTidakPasti.bersihkan();
    dispatch(clearUser());
    await persistor.purge();
    localStorage.clear();
    sessionStorage.clear();
    navigate('/login', { replace: true });
    await Promise.all([pencabutan, pencabutanMobile]);
  }, [accessToken, deviceId, dispatch, navigate, queryClient]);
};

export default useLogout;
