import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { persistor } from 'src/store/Store';
import { kepemilikanSesi, penyimpananSinkron } from 'src/store/sesiBersama';
import { bersihkanPenyimpananBilaMilik, identitasDariIsi } from 'src/utils/kepemilikanSesi';
import { KUNCI_SESI } from 'src/utils/penjagaSesi';
import { clearUser } from 'src/store/apps/user/userSlice';
import isTokenExpired from 'src/utils/isTokenExpired';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';
import { jalurLogout } from 'src/apps/presensi-pegawai/sesiPresensi';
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
        // Sesi presensi terbatas memakai logout di bawah /api/v1/presensi-pegawai; sesi lain logout biasa.
        .delete(jalurLogout(accessToken), {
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

    // Sesi API mobile wali (fitur pemantauan) ikut dicabut tanpa ditunggu; tokennya dibaca sekarang, sebelum penyimpanan
    // dibersihkan. Tidak ada sesi = tidak ada panggilan. Sesi mobile dipakai bersama semua tab, jadi hanya tab pemilik sesi
    // yang boleh mencabutnya (diperiksa sebelum clearUser, sama dengan forceLogout).
    let milikTab = true;
    try {
      milikTab = kepemilikanSesi.bolehMenghapus(identitasDariIsi(penyimpananSinkron.getItem(KUNCI_SESI)));
    } catch { /* penyimpanan menolak dibaca */ }
    const pencabutanMobile = milikTab ? keluarMobile() : null;

    // Setiap langkah penyimpanan dilindungi: penyimpanan yang melempar (SecurityError, kuota) tidak boleh menghentikan keluar.
    queryClient.clear();
    // Kunci hasil belum pasti memuat nama dari sesi ini; tidak boleh terbawa ke akun berikutnya.
    penyimpanKunciHasilTidakPasti.bersihkan();
    try { dispatch(clearUser()); } catch { /* penyimpanan menolak; state Redux sudah dikosongkan */ }
    try { await persistor.purge(); } catch { /* ditolak */ }
    // Penghapusan seluruh localStorage hanya bila kunci sesi masih milik tab ini: tab yang sesinya sudah diganti tab lain
    // (logout dari tab usang) tidak boleh menghapus sesi baru itu.
    bersihkanPenyimpananBilaMilik(penyimpananSinkron, kepemilikanSesi);
    try { sessionStorage.clear(); } catch { /* ditolak */ }
    navigate('/login', { replace: true });
    await Promise.all([pencabutan, pencabutanMobile]);
  }, [accessToken, deviceId, dispatch, navigate, queryClient]);
};

export default useLogout;
